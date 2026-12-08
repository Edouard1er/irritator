#include "graph-observations.hpp"
#include <rapidjson/document.h>
#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>

#include <chrono>
#include <iomanip>
#include <iostream>
#include <map>
#include <optional>
#include <set>
#include <string_view>
#include <vector>
#include "guiers-coupled.hpp"
#include "guiers-checkpoint.hpp"
#include "guiers-departure.hpp"
#include "guiers-economy-native.hpp"
#include "guiers-spatial-choice.hpp"

namespace {
unsigned capacity(const char* setting, unsigned historical, unsigned guarded_maximum)
{
    return guiers_budget::read(setting, historical,
        std::getenv("GUIERS_PROCESS_MEMORY_BYTES") ? guarded_maximum : historical);
}

unsigned boat_budget() { return capacity("GUIERS_BOATS", 100, 2048); }
using rapidjson::Value;
using clock_type = std::chrono::steady_clock;
using graph_native::require_native;
using graph_native::run_error;

class guiers_output_stream {
public:
    using Ch = char;

    void Put(Ch value)
    {
        if (used == buffer.size()) Flush();
        buffer[used++] = value;
    }

    void Flush()
    {
        if (!used) return;
        const auto started = clock_type::now();
        std::cout.write(buffer.data(), static_cast<std::streamsize>(used));
        if (!std::cout) throw run_error("OUTPUT_LIMIT", "Could not transmit native Guiers JSON");
        transmission += clock_type::now() - started;
        used = 0;
    }

    clock_type::duration transmission{};

private:
    std::array<Ch, 64 * 1024> buffer{};
    std::size_t used = 0;
};

const Value& field(const Value& object, const char* key)
{
    if (!object.IsObject() || !object.HasMember(key))
        throw std::invalid_argument(std::string("Missing mobility field: ") + key);
    return object[key];
}

double number(const Value& object, const char* key, double low, double high)
{
    const auto& value = field(object, key);
    if (!value.IsNumber() || !std::isfinite(value.GetDouble()) ||
        value.GetDouble() < low || value.GetDouble() > high)
        throw std::invalid_argument(std::string("Invalid mobility field: ") + key);
    return value.GetDouble();
}

struct itinerary {
    double start;
    std::vector<double> delays;
    double distance = 0., hours = 0.;
    unsigned arrival = 0;
    unsigned net = 0;
    unsigned operation = 0;
    std::vector<irt::model_id> stages;
    irt::model_id departure{};
};

struct emission {
    double day;
    unsigned boat;
    unsigned stage;
    irt::model_id native_id;
    void checkpoint(auto& archive) { archive(day, boat, stage, native_id); }
};

double milliseconds(clock_type::duration duration)
{
    return std::chrono::duration<double, std::milli>(duration).count();
}

unsigned index(const Value& object, const char* key, unsigned limit)
{
    const auto& value = field(object, key);
    if (!value.IsUint() || value.GetUint() >= limit)
        throw std::invalid_argument(std::string("Invalid fishing index: ") + key);
    return value.GetUint();
}

void configure_net(irt::hierarchical_state_machine& hsm, bool coupled)
{
    using machine = irt::hierarchical_state_machine;
    using port = machine::variable;
    constexpr machine::state_id root = 0, ready = 1, immersed = 2,
                                active = 3, retained = 4, removed = 5;
    require_native(hsm.set_state(root, machine::invalid_state_id, ready),
                   "INITIALIZATION_ERROR", "Initialize fishing states");
    require_native(hsm.set_state(ready, root), "INITIALIZATION_ERROR", "Configure undeployed net");
    require_native(hsm.set_state(immersed, root, active), "INITIALIZATION_ERROR", "Configure immersion");
    require_native(hsm.set_state(active, immersed), "INITIALIZATION_ERROR", "Configure active net");
    require_native(hsm.set_state(retained, immersed), "INITIALIZATION_ERROR", "Configure retained net");
    require_native(hsm.set_state(removed, root), "INITIALIZATION_ERROR", "Configure removed net");
    auto transition = [&](machine::state_id from, machine::state_id to,
                          unsigned operation, port output) {
        auto& state = hsm.states[from];
        const auto mask = static_cast<irt::u8>(0b1000u >> operation);
        state.condition.set(mask, mask);
        state.if_transition = to;
        state.if_action.set_output(output, coupled && operation == 2 ? 0.f : 1.f);
    };
    transition(ready, immersed, 0, port::port_0);
    transition(removed, immersed, 0, port::port_0);
    transition(active, retained, 1, port::port_1);
    transition(retained, retained, 1, port::port_1);
    transition(immersed, removed, 2, port::port_2);
}

void configure_pressure(guiers_coupled::configuration& config, const Value& input, double end)
{
    const auto fields_allowed = [](const Value& row, std::initializer_list<std::string_view> allowed) {
        if (!row.IsObject()) throw std::invalid_argument("Invalid native reserve object");
        std::set<std::string_view> seen;
        for (const auto& member : row.GetObject()) {
            const std::string_view key(member.name.GetString(), member.name.GetStringLength());
            if (std::ranges::find(allowed, key) == allowed.end() || !seen.insert(key).second)
                throw std::invalid_argument("Unknown or duplicate native reserve field");
        }
    };
    fields_allowed(input, {"schemaVersion", "reserves"});
    number(input, "schemaVersion", 1., 1.);
    const auto& reserves = field(input, "reserves");
    if (!reserves.IsArray() || reserves.Empty() || reserves.Size() > 16)
        throw std::invalid_argument("Invalid native reserve count");
    struct interval { double start, end, coefficient; };
    std::vector<std::vector<interval>> by_cell(config.cells.size());
    config.strict_intervals.resize(config.cells.size());
    std::set<std::string_view> ids;
    unsigned memberships = 0;
    for (const auto& rule : reserves.GetArray()) {
        fields_allowed(rule, {"id", "startDay", "endDay", "mode", "coefficient", "cells"});
        const auto& id = field(rule, "id");
        if (!id.IsString()) throw std::invalid_argument("Invalid native reserve identifier");
        const std::string_view name(id.GetString(), id.GetStringLength());
        constexpr std::string_view alphanumeric = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
        if (name.empty() || name.size() > 32 || alphanumeric.find(name.front()) == std::string_view::npos ||
            name.find_first_not_of("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_") != std::string_view::npos ||
            !ids.insert(name).second) throw std::invalid_argument("Invalid or duplicate native reserve identifier");
        const auto start = number(rule, "startDay", 0., 1000.);
        const auto until = field(rule, "endDay").IsNull() ? std::numeric_limits<double>::infinity() :
            number(rule, "endDay", 0., 1000.);
        if (until <= start) throw std::invalid_argument("Invalid native reserve interval");
        const auto& mode = field(rule, "mode");
        if (!mode.IsString()) throw std::invalid_argument("Invalid native reserve application");
        const std::string_view application(mode.GetString(), mode.GetStringLength());
        double coefficient = 0.;
        if (application == "residual-pressure") coefficient = number(rule, "coefficient", 0., 1.);
        else if (application != "strict" || rule.HasMember("coefficient"))
            throw std::invalid_argument("Invalid native reserve application");
        const auto& cells = field(rule, "cells");
        if (!cells.IsArray() || cells.Empty() || (memberships += cells.Size()) > 1800)
            throw std::invalid_argument("Invalid native reserve memberships");
        std::set<unsigned> seen;
        for (const auto& cell : cells.GetArray()) {
            if (!cell.IsUint() || cell.GetUint() >= by_cell.size() || !seen.insert(cell.GetUint()).second)
                throw std::invalid_argument("Unknown or repeated native reserve cell");
            by_cell[cell.GetUint()].push_back({start, until, coefficient});
            if (application == "strict")
                config.strict_intervals[cell.GetUint()].emplace_back(start, until);
        }
        if (start <= end) config.observation_days.push_back(start);
        if (until <= end) config.observation_days.push_back(until);
    }
    std::ranges::sort(config.observation_days);
    config.observation_days.erase(std::unique(config.observation_days.begin(), config.observation_days.end()),
        config.observation_days.end());
    config.pressure_version = true;
    config.pressure.resize(by_cell.size());
    for (unsigned i = 0; i < by_cell.size(); ++i) {
        const auto& intervals = by_cell[i];
        if (intervals.empty()) continue;
        std::set<double> dates{0.};
        for (const auto& rule : intervals) {
            if (rule.start <= end) dates.insert(rule.start);
            if (rule.end <= end) dates.insert(rule.end);
        }
        auto& schedule = config.pressure[i];
        for (const auto day : dates) {
            double coefficient = 1.;
            for (const auto& rule : intervals)
                if (rule.start <= day && day < rule.end) coefficient = std::min(coefficient, rule.coefficient);
            if (schedule.empty() || schedule.back().second != coefficient) schedule.emplace_back(day, coefficient);
        }
    }
}

guiers_coupled::configuration ecology_configuration(const Value& request, unsigned nets, double end)
{
    const auto& input = field(request, "ecology");
    const bool reaction = input.HasMember("reactionVersion");
    if (reaction) number(input, "reactionVersion", 1., 1.);
    guiers_coupled::configuration config{
        number(input, "quantumDensity", std::numeric_limits<double>::denorm_min(), 0.1),
        number(input, "sampleStepDay", 0.001, 30.)};
    config.reaction_observation = reaction;
    // At most 256 MiB of raw doubles, before growth and JSON serialization.
    config.observation_budget = capacity("GUIERS_OBSERVATION_VALUES", 1'000'000, 32 * 1024 * 1024);
    const auto& cells = field(input, "cells");
    const auto& edges = field(input, "edges");
    const auto& shares = field(input, "shares");
    if (!cells.IsArray() || cells.Empty() || !edges.IsArray() || !shares.IsArray())
        throw std::invalid_argument("Invalid coupled topology dimensions");
    const auto share_budget = capacity("GUIERS_CONTRIBUTIONS", 1000, 32 * 1024 * 1024 / 40);
    if (shares.Size() > share_budget)
        throw run_error("COMPUTATION_LIMIT", guiers_budget::exceeded("net contributions", shares.Size(), share_budget, "GUIERS_CONTRIBUTIONS"));
    if (input.HasMember("observationDays")) {
        const auto& dates = input["observationDays"];
        if (!dates.IsArray() || dates.Size() > 32)
            throw std::invalid_argument("Invalid additional observation dates");
        double previous = -1.;
        for (const auto& date : dates.GetArray()) {
            if (!date.IsNumber() || !std::isfinite(date.GetDouble()) ||
                date.GetDouble() <= previous || date.GetDouble() < 0. || date.GetDouble() > end)
                throw std::invalid_argument("Invalid additional observation date");
            previous = date.GetDouble();
            config.observation_days.push_back(previous);
        }
    }
    if (input.HasMember("recovery")) {
        const auto& recovery = input["recovery"];
        const auto boat_count = index(recovery, "boatCount", boat_budget() + 1);
        const auto& net_boats = field(recovery, "netBoats");
        if (!net_boats.IsArray() || net_boats.Size() != nets)
            throw std::invalid_argument("Invalid native catch beneficiaries");
        config.recovery.emplace(guiers_coupled::recovery_configuration{boat_count, {}});
        for (const auto& boat : net_boats.GetArray()) {
            if (!boat.IsUint() || boat.GetUint() >= boat_count)
                throw std::invalid_argument("Invalid native catch beneficiary index");
            config.recovery->net_boats.push_back(boat.GetUint());
        }
    }
    const auto recovery_columns = config.recovery ? config.recovery->frame_width() : 0;
    if ((std::ceil(end / config.step) + 1.) *
        (4 + 6 * cells.Size() + edges.Size() + 3 * shares.Size() + recovery_columns +
         (reaction ? 1 + cells.Size() + edges.Size() : 0)) > config.observation_budget)
        throw run_error("OUTPUT_LIMIT", "Regular grid exceeds GUIERS_OBSERVATION_VALUES before collecting event dates");
    for (const auto& cell : cells.GetArray()) {
        const auto area = number(cell, "areaKm2", std::numeric_limits<double>::min(), 1e4);
        if (config.quantum * area == 0. || !std::isfinite(1. / area))
            throw std::invalid_argument("Coupled area cannot represent its density gain or stock quantum");
        config.cells.push_back({area,
                                number(cell, "initialBiomassKg", 0., 1e9),
                                reaction ? number(cell, "growthPerDay", 0., 10.) : 0.,
                                reaction ? number(cell, "capacityDensityKgKm2", 0.01, 1e5) : 100.});
    }
    std::set<std::pair<unsigned, unsigned>> seen;
    for (const auto& edge : edges.GetArray()) {
        const auto from = index(edge, "from", cells.Size());
        const auto to = index(edge, "to", cells.Size());
        if (from >= to || !seen.emplace(from, to).second)
            throw std::invalid_argument("Unexpected coupled interface endpoints");
        config.edges.push_back({from, to, number(edge, "conductance", 0., 1e3)});
    }
    std::set<std::tuple<unsigned, unsigned, std::vector<std::string_view>>> contributions;
    for (const auto& share : shares.GetArray()) {
        const auto net = index(share, "net", nets);
        const auto cell = index(share, "cell", cells.Size());
        std::vector<std::string_view> reserve_ids;
        if (share.HasMember("reserveIds")) {
            const auto& ids = share["reserveIds"];
            if (!ids.IsArray() || ids.Size() > 16)
                throw std::invalid_argument("Invalid net/population reserve membership");
            for (const auto& id : ids.GetArray()) {
                if (!id.IsString() || id.GetStringLength() == 0 || id.GetStringLength() > 32)
                    throw std::invalid_argument("Invalid net/population reserve identifier");
                reserve_ids.emplace_back(id.GetString(), id.GetStringLength());
            }
            if (!std::ranges::is_sorted(reserve_ids) || std::ranges::adjacent_find(reserve_ids) != reserve_ids.end())
                throw std::invalid_argument("Invalid net/population reserve membership order");
        }
        if (!contributions.emplace(net, cell, std::move(reserve_ids)).second)
            throw std::invalid_argument("Repeated coupled net and cell");
        const auto minimum_length = share.HasMember("reserveIds") ? std::numeric_limits<double>::min() : 1e-9;
        guiers_coupled::share_input entry{net, cell, number(share, "lengthKm", minimum_length, 100.),
                                         number(share, "beta", 0., 1.)};
        if (share.HasMember("pressure")) {
            const auto& values = share["pressure"];
            if (!values.IsArray() || values.Empty() || values.Size() > 33)
                throw std::invalid_argument("Invalid net/population pressure schedule");
            double previous = -1.;
            for (const auto& point : values.GetArray()) {
                if (!point.IsArray() || point.Size() != 2 || !point[0].IsNumber() || !point[1].IsNumber())
                    throw std::invalid_argument("Invalid net/population pressure entry");
                const auto date = point[0].GetDouble(), coefficient = point[1].GetDouble();
                if (!std::isfinite(date) || date <= previous || date < 0. || date > end ||
                    (previous < 0. && date != 0.) || !std::isfinite(coefficient) || coefficient < 0. || coefficient > 1.)
                    throw std::invalid_argument("Invalid net/population pressure coefficient or date");
                entry.pressure.emplace_back(date, coefficient);
                previous = date;
            }
            config.pressure_version = true;
        }
        config.shares.push_back(std::move(entry));
    }
    if (input.HasMember("reservePressure")) configure_pressure(config, input["reservePressure"], end);
    return config;
}

guiers_economy::settings economy_configuration(const Value& input, unsigned boats, double end)
{
    guiers_economy::settings config;
    const auto& tariffs = field(input, "tariffs");
    const auto& reads = field(input, "observationDays");
    const auto& detailed = field(input, "detailed");
    if (number(input, "schemaVersion", 1., 1.) != 1. || !tariffs.IsArray() || tariffs.Size() != boats ||
        !reads.IsArray() || reads.Size() > 32 || !detailed.IsBool())
        throw std::invalid_argument("Invalid native economy configuration");
    for (const auto& tariff : tariffs.GetArray()) {
        const auto& hourly = field(tariff, "hourly");
        if (!hourly.IsBool()) throw std::invalid_argument("Invalid native navigation tariff");
        config.boats.push_back({number(tariff, "initial", 0., 1e12), number(tariff, "price", 0., 1e12),
            number(tariff, "fraction", 0., 1.), number(tariff, "fuelPrice", 0., 1e12),
            number(tariff, "rate", 0., 1e6), number(tariff, "tripCost", 0., 1e12), hourly.GetBool()});
    }
    double previous = -1.;
    for (const auto& date : reads.GetArray()) {
        if (!date.IsNumber() || !std::isfinite(date.GetDouble()) || date.GetDouble() <= previous ||
            date.GetDouble() < 0. || date.GetDouble() > end)
            throw std::invalid_argument("Invalid economic observation date");
        previous = date.GetDouble();
        config.reads.push_back(previous);
    }
    config.detailed = detailed.GetBool();
    return config;
}

std::vector<guiers_economy::operation> economic_operations(
    const Value& metadata, const Value& trips, const std::vector<itinerary>& fleet,
    const guiers_coupled::graph& ecology, const guiers_coupled::recovery_configuration& recovery)
{
    using guiers_economy::kind;
    std::vector<guiers_economy::operation> operations;
    if (!metadata.IsArray() || metadata.Size() != fleet.size())
        throw std::invalid_argument("Invalid native economy trip identities");
    for (unsigned i = 0; i < fleet.size(); ++i) {
        const auto& trip = fleet[i];
        const auto boat = index(metadata[i], "boat", recovery.boat_count);
        const auto order = index(metadata[i], "order", metadata.Size());
        const auto& returning = field(metadata[i], "baseReturn");
        if (boat != recovery.net_boats[trip.net] || !returning.IsBool())
            throw std::invalid_argument("Invalid economic beneficiary or return");
        double day = trip.start;
        operations.push_back({kind::departure, day, boat, i, 0, trip.net, trip.stages.front()});
        for (unsigned s = 0; s < trip.stages.size(); ++s) {
            if (s > 0) {
                const double previous = day;
                day += trip.delays[s - 1];
                const auto& stage = trips[i]["stages"][s - 1];
                if (stage.HasMember("lengthM"))
                    operations.push_back({kind::navigation, day, boat, i, s, trip.net, trip.stages[s],
                        stage["lengthM"].GetDouble() / 1000., (day - previous) * 24.});
            }
            if (s == trip.arrival && trip.operation != 0)
                operations.push_back({kind::recovery, day, boat, i, s, trip.net, ecology.transfer_source(trip.net),
                    0., 0., order});
        }
        if (returning.GetBool())
            operations.push_back({kind::landing, day, boat, i, static_cast<unsigned>(trip.stages.size() - 1),
                trip.net, trip.stages.back()});
    }
    return operations;
}

struct departure_configuration {
    guiers_departure::policy rule;
    std::vector<guiers_departure::candidate> candidates;
    std::vector<unsigned> trip_opportunities, accounts, predecessors;
};

std::string departure_text(const Value& row, const char* key)
{
    const auto& value = field(row, key);
    if (!value.IsString() || !value.GetStringLength() || value.GetStringLength() > 160 ||
        std::string_view(value.GetString(), value.GetStringLength()).find('\0') != std::string_view::npos)
        throw std::invalid_argument("Invalid departure identity or provenance");
    return std::string(value.GetString(), value.GetStringLength());
}

bool departure_flag(const Value& row, const char* key)
{
    const auto& value = field(row, key);
    if (!value.IsBool()) throw std::invalid_argument("Invalid departure admissibility flag");
    return value.GetBool();
}

struct validated_cycle {
    std::vector<unsigned> trips;
    unsigned net = guiers_economy::unconditional;
    double finish, distance = 0., hours = 0.;
    std::vector<double> arrivals;
};

validated_cycle validate_cycle(const Value& trips, double day, unsigned boat, unsigned branch,
    const Value& metadata, const std::vector<itinerary>& fleet,
    const guiers_coupled::recovery_configuration& recovery, std::vector<unsigned>& trip_branches)
{
    using guiers_economy::unconditional;
    if (!trips.IsArray() || trips.Size() < 2)
        throw std::invalid_argument("Conditional itinerary must belong to a complete, autonomous cycle");
    validated_cycle cycle{{}, unconditional, day};
    double last_arrival = -1.;
    for (unsigned i = 0; i < trips.Size(); ++i) {
        const auto& raw = trips[i];
        if (!raw.IsUint() || raw.GetUint() >= fleet.size())
            throw std::invalid_argument("Unknown conditional itinerary");
        const auto trip = raw.GetUint();
        const auto& route = fleet[trip];
        const auto expected_operation = i == 0 ? 0U : i + 1 == trips.Size() ? 2U : 1U;
        if (trip_branches[trip] != unconditional || route.operation != expected_operation ||
            index(metadata[trip], "boat", recovery.boat_count) != boat || recovery.net_boats[route.net] != boat ||
            !departure_flag(metadata[trip], "baseReturn") ||
            (i == 0 ? route.start != day : route.net != cycle.net || route.start <= cycle.finish))
            throw std::invalid_argument("Conditional itinerary must belong to a complete, autonomous cycle");
        cycle.net = route.net;
        double arrival = route.start;
        for (unsigned stage = 0; stage < route.arrival; ++stage) arrival += route.delays[stage];
        if (arrival <= last_arrival)
            throw std::invalid_argument("Conditional net operations must have strictly increasing dates");
        last_arrival = arrival;
        cycle.arrivals.push_back(arrival);
        cycle.finish = route.start;
        for (const auto delay : route.delays) cycle.finish += delay;
        cycle.distance += route.distance;
        cycle.hours += route.hours;
        trip_branches[trip] = branch;
        cycle.trips.push_back(trip);
    }
    return cycle;
}

departure_configuration configure_departures(const Value& input, const Value& metadata,
    const std::vector<itinerary>& fleet, const guiers_coupled::recovery_configuration& recovery, double end)
{
    using guiers_departure::basis;
    using guiers_departure::policy;
    using guiers_economy::unconditional;
    const auto rule = departure_text(input, "policy");
    const auto& groups = field(input, "opportunities");
    if (number(input, "schemaVersion", 1., 1.) != 1. ||
        (rule != "historical" && rule != "cash-constraint") ||
        !groups.IsArray() || groups.Empty() || groups.Size() > fleet.size() ||
        !metadata.IsArray() || metadata.Size() != fleet.size())
        throw std::invalid_argument("Invalid departure policy or opportunity count");
    departure_configuration config{rule == "historical" ? policy::historical : policy::cash};
    config.trip_opportunities.assign(fleet.size(), unconditional);
    std::vector last(recovery.boat_count, unconditional);
    std::vector terminal(recovery.boat_count, -1.);
    std::vector<std::string> account_ids(recovery.boat_count);
    std::set<std::string> ids, programs, used_accounts;
    for (const auto& group : groups.GetArray()) {
        auto id = departure_text(group, "id");
        auto account = departure_text(group, "accountId");
        auto program = departure_text(group, "programId");
        const auto boat = index(group, "boat", recovery.boat_count);
        const auto day = number(group, "day", 0., end);
        const auto& trips = field(group, "trips");
        if (!ids.emplace(id).second || !programs.emplace(program).second ||
            !trips.IsArray() || trips.Size() < 2 || day <= terminal[boat] ||
            (!account_ids[boat].empty() && account_ids[boat] != account))
            throw std::invalid_argument("Departure opportunities must have distinct identities and separated complete cycles");
        if (account_ids[boat].empty() && !used_accounts.emplace(account).second)
            throw std::invalid_argument("Departure opportunities cannot share an account between boats");
        account_ids[boat] = account;
        const auto& forecast = field(group, "estimate");
        const auto mode = departure_text(forecast, "mode");
        if (mode != "distance" && mode != "duration" && mode != "unpowered")
            throw std::invalid_argument("Invalid departure fuel mode");
        guiers_departure::estimate estimate{
            mode == "distance" ? basis::distance : mode == "duration" ? basis::duration : basis::unpowered,
            number(forecast, "fuelPrice", 0., 1e9), number(forecast, "rate", 0., 1e6),
            number(forecast, "plannedDistanceKm", 0., 1e7), number(forecast, "plannedHours", 0., 2400.),
            number(forecast, "fees", 0., 1e12), departure_text(forecast, "provenance")};
        if (mode == "unpowered" && estimate.rate != 0.)
            throw std::invalid_argument("Unpowered departure must have zero fuel consumption");
        guiers_departure::candidate candidate{std::move(id), std::move(account), std::move(program), day,
            number(group, "minimumCash", 0., 1e12), std::move(estimate), departure_flag(group, "boatAvailable"),
            departure_flag(group, "netAvailable"), departure_flag(group, "institutionalAllowed")};
        auto cycle = validate_cycle(trips, day, boat, static_cast<unsigned>(config.candidates.size()),
            metadata, fleet, recovery, config.trip_opportunities);
        candidate.trips = std::move(cycle.trips);
        terminal[boat] = cycle.finish;
        config.predecessors.push_back(last[boat]);
        last[boat] = static_cast<unsigned>(config.candidates.size());
        config.accounts.push_back(boat);
        config.candidates.push_back(std::move(candidate));
    }
    if (std::ranges::find(config.trip_opportunities, unconditional) != config.trip_opportunities.end())
        throw std::invalid_argument("Every conditional itinerary must have an opportunity");
    return config;
}

struct spatial_configuration {
    std::vector<guiers_spatial::opportunity> opportunities;
    std::vector<unsigned> trip_branches, accounts, predecessors;
    std::optional<guiers_spatial::adaptive_knowledge> knowledge;
    std::optional<guiers_selection::configuration> selection;
    std::vector<guiers_anticipation::plan> experiments;
    bool interactions = false;
};

bool persistent_mode(const Value& anticipation)
{
    if (!anticipation.IsObject() || !anticipation.HasMember("prospectiveState")) return false;
    const auto& state = field(anticipation, "prospectiveState");
    number(state, "schemaVersion", 1., 1.);
    const auto mode = departure_text(state, "mode");
    if (mode != "reconstruction" && mode != "persistent")
        throw std::invalid_argument("Invalid prospective state mode");
    return mode == "persistent";
}

void configure_prospective_state(guiers_anticipation::plan& plan, const Value& raw)
{
    plan.persistent = persistent_mode(raw);
    plan.assimilation_alpha = 0.;
    if (raw.HasMember("prospectiveState") && raw["prospectiveState"].HasMember("alpha")) {
        if (!plan.persistent) throw std::invalid_argument("Assimilation requires persistent stock");
        plan.assimilation_alpha = number(raw["prospectiveState"], "alpha", 0., 1.);
    }
}

guiers_anticipation::redistribution read_redistribution(const Value& raw)
{
    const auto& declared = field(raw, "redistribution");
    if (departure_text(declared, "capacityAssumption") != guiers_anticipation::capacity_assumption)
        throw std::invalid_argument("M2 requires comparable effective compartment capacity");
    return {number(declared, "gamma", 0., .5), departure_text(declared, "provenance")};
}

void configure_anticipation(spatial_configuration& spatial, const Value& raw, const Value* interaction)
{
    using namespace guiers_anticipation;
    number(raw, "schemaVersion", 1., 1.);
    const auto horizon = number(raw, "horizon", 1., 2.);
    const auto budget = raw.HasMember("maxChildRunCalls") ? number(raw, "maxChildRunCalls", 1., 64.) : 64.;
    if (std::floor(horizon) != horizon || std::floor(budget) != budget)
        throw std::invalid_argument("Anticipation horizon and budget must be integers");
    const auto model = raw.HasMember("model") ? departure_text(raw, "model") : "M1";
    const auto program_set = raw.HasMember("programSet") ? departure_text(raw, "programSet") : "repeated";
    if ((model != "M0" && model != "M1" && model != "M2") ||
        (program_set != "repeated" && program_set != "mixed"))
        throw std::invalid_argument("Invalid anticipation model or program set");
    if (raw.HasMember("modelSelection")) {
        const auto& selection = field(raw, "modelSelection");
        const auto initial = departure_text(selection, "initialModel");
        const auto found = std::ranges::find(representation_names, initial);
        if (number(selection, "schemaVersion", 1., 1.) != 1. ||
            departure_text(selection, "mode") != "adaptive" || found == std::end(representation_names) ||
            interaction || spatial.knowledge || raw.HasMember("model") || raw.HasMember("redistribution") ||
            raw.HasMember("prospectiveState") || selection.HasMember("alpha") ||
            spatial.opportunities.size() > 4 || std::ranges::any_of(spatial.accounts,
                [&](unsigned account) { return account != spatial.accounts.front(); }))
            throw std::invalid_argument("Adaptive model selection requires one actor, declared knowledge and at most four occasions");
        spatial.selection.emplace(guiers_selection::configuration{
            static_cast<representation>(found - std::begin(representation_names)), read_redistribution(selection)});
    }
    const bool depletion = model != "M0";
    plan defaults;
    defaults.requested_horizon = static_cast<unsigned>(horizon);
    defaults.budget = static_cast<unsigned>(budget);
    configure_prospective_state(defaults, raw);
    if (defaults.persistent && (!depletion || spatial.knowledge))
        throw std::invalid_argument("Persistent stock requires M1 or M2 and fixed declared knowledge");
    defaults.model = model == "M2" ? representation::redistribution :
                     depletion ? representation::depletion : representation::constant_capture;
    defaults.experimental = spatial.selection || defaults.persistent || raw.HasMember("model") || raw.HasMember("programSet");
    if (model == "M2") {
        defaults.exchange = read_redistribution(raw);
    } else if (raw.HasMember("redistribution")) {
        throw std::invalid_argument("Redistribution parameters require M2");
    }
    std::map<std::string, plan> actors;
    if (interaction) {
        if (number(*interaction, "schemaVersion", 1., 1.) != 1. || !depletion || spatial.knowledge)
            throw std::invalid_argument("Interactions require M1 or M2 with fixed declared knowledge");
        std::map<std::string, unsigned> occasions;
        for (const auto& op : spatial.opportunities)
            if (++occasions[op.account] > 3)
                throw std::invalid_argument("Interactions allow at most three occasions per account");
        if (occasions.size() > 2)
            throw std::invalid_argument("Interactions allow at most two actors");
        defaults.experimental = true;
        spatial.interactions = true;
        if (interaction->HasMember("accounts")) {
            const auto& entries = field(*interaction, "accounts");
            if (!entries.IsArray() || entries.Size() > occasions.size())
                throw std::invalid_argument("Invalid interaction account overrides");
            for (const auto& entry : entries.GetArray()) {
                const auto id = departure_text(entry, "accountId");
                if (!occasions.contains(id) || actors.contains(id))
                    throw std::invalid_argument("Unknown or duplicate interaction account " + id);
                auto actor = defaults;
                if (entry.HasMember("model")) {
                    const auto name = departure_text(entry, "model");
                    if (name != "M1" && name != "M2")
                        throw std::invalid_argument("Interaction accounts require M1 or M2");
                    actor.model = name == "M1" ? representation::depletion : representation::redistribution;
                }
                if (actor.model == representation::redistribution) {
                    if (entry.HasMember("redistribution")) actor.exchange = read_redistribution(entry);
                    if (!actor.exchange) throw std::invalid_argument("Interaction M2 requires redistribution");
                } else {
                    if (entry.HasMember("redistribution"))
                        throw std::invalid_argument("Redistribution parameters require M2");
                    actor.exchange.reset();
                }
                if (entry.HasMember("prospectiveState")) configure_prospective_state(actor, entry);
                if (entry.HasMember("maxChildRunCalls")) {
                    const auto limit = number(entry, "maxChildRunCalls", 1., budget);
                    if (std::floor(limit) != limit)
                        throw std::invalid_argument("Interaction child budget must be an integer");
                    actor.budget = static_cast<unsigned>(limit);
                }
                actors.emplace(id, std::move(actor));
            }
        }
    }
    const bool mixed = program_set == "mixed";
    const auto names = mixed ? std::span<const char* const>(mixed_programs) :
                               std::span<const char* const>(actions);
    const auto canonical = mixed ? std::span<const unsigned>(mixed_order) : std::span<const unsigned>(repeated_order);
    std::vector<unsigned> order(canonical.begin(), canonical.end());
    if (raw.HasMember("programOrder")) {
        const auto& declared = field(raw, "programOrder");
        if (!declared.IsArray() || declared.Size() != order.size())
            throw std::invalid_argument("Anticipation program order must contain every program in the set");
        unsigned seen = 0;
        for (unsigned i = 0; i < order.size(); ++i) {
            const auto& label = declared[i];
            if (!label.IsString()) throw std::invalid_argument("Invalid anticipation program");
            const auto found = std::ranges::find(names, std::string_view(label.GetString(), label.GetStringLength()));
            if (found == names.end() || (seen & (1u << (found - names.begin()))))
                throw std::invalid_argument("Anticipation program order must contain every program in the set once");
            order[i] = static_cast<unsigned>(found - names.begin());
            seen |= 1u << order[i];
        }
    }
    std::map<guiers_spatial::memory_key, fraction> fractions;
    if (depletion) {
        const auto& entries = field(raw, "fractions");
        if (!entries.IsArray() || entries.Empty() || entries.Size() > 2 * spatial.opportunities.size())
            throw std::invalid_argument("Anticipation requires a capture fraction per account and zone");
        for (const auto& entry : entries.GetArray()) {
            const guiers_spatial::memory_key key{departure_text(entry, "accountId"), departure_text(entry, "zone")};
            const auto eta = number(entry, "eta", 0., 1.);
            if (eta == 0. || !fractions.emplace(key, fraction{eta, departure_text(entry, "provenance")}).second)
                throw std::invalid_argument("Anticipation requires a unique, strictly positive eta per account and zone");
        }
    } else if (raw.HasMember("fractions")) {
        throw std::invalid_argument("Constant capture does not use capture fractions");
    }
    std::vector<unsigned> single_cycle_order;
    if (mixed)
        for (const auto code : order) {
            const auto action = code / 3;
            if (std::ranges::find(single_cycle_order, action) == single_cycle_order.end())
                single_cycle_order.push_back(action);
        }
    constexpr auto none = guiers_economy::unconditional;
    std::vector successor(spatial.opportunities.size(), none);
    for (unsigned i = 0; i < spatial.predecessors.size(); ++i)
        if (const auto previous = spatial.predecessors[i]; previous != none) successor[previous] = i;

    std::set<guiers_spatial::memory_key> used;
    for (unsigned i = 0; i < spatial.opportunities.size(); ++i) {
        const auto& op = spatial.opportunities[i];
        if (op.rule != guiers_spatial::policy::catch_weight && op.rule != guiers_spatial::policy::gain)
            throw std::invalid_argument("Anticipation requires spatial policy P2 or P3");
        const auto actor = actors.find(op.account);
        auto experiment = actor == actors.end() ? defaults : actor->second;
        experiment.mixed = mixed;
        const auto next = successor[i];
        experiment.horizon = next == none ? 1U : experiment.requested_horizon;
        experiment.order = mixed && experiment.horizon == 1 ? single_cycle_order : order;
        for (unsigned a = 0; depletion && a < op.alternatives.size(); ++a) {
            const guiers_spatial::memory_key key{op.account, op.alternatives[a].zone};
            const auto fraction = fractions.find(key);
            if (fraction == fractions.end())
                throw std::invalid_argument("Missing anticipation fraction for " + op.account + "/" + key.second);
            used.insert(key);
            experiment.fractions[a] = fraction->second;
        }
        if ((experiment.persistent || spatial.selection) && spatial.predecessors[i] == none) {
            const auto first = op.alternatives[0].expected_kg / experiment.fractions[0].eta;
            const auto second = op.alternatives[1].expected_kg / experiment.fractions[1].eta;
            if (!std::isfinite(first + second))
                throw std::invalid_argument("Non-finite initial persistent stock");
        }
        for (unsigned j = 0; j < experiment.horizon; ++j) {
            const auto& future = j == 0 ? op : spatial.opportunities[next];
            experiment.schedules[0][j].day = experiment.schedules[0][j].return_day = future.day;
            for (unsigned a = 0; a < op.alternatives.size(); ++a) {
                const auto candidate = std::ranges::find(future.alternatives, op.alternatives[a].zone,
                    &guiers_spatial::alternative::zone);
                if (candidate == future.alternatives.end())
                    throw std::invalid_argument("Anticipation requires the same two stable zones per account");
                const auto& e = candidate->expected;
                const auto fuel = (e.price * e.rate) * (e.mode == guiers_departure::basis::duration ? e.hours : e.distance);
                experiment.schedules[a + 1][j] = {future.day, candidate->finish, future.minimum, fuel, e.fees,
                    future.fish_price, future.sold_fraction, candidate->permitted,
                    candidate->boat_available && candidate->net_available};
            }
        }
        spatial.experiments.push_back(std::move(experiment));
    }
    if (used.size() != fractions.size()) throw std::invalid_argument("Unused anticipation fraction");
}

bool adaptive_mode(const Value& choice)
{
    if (!choice.IsObject() || !choice.HasMember("knowledge")) return false;
    const auto& knowledge = choice["knowledge"];
    const auto mode = departure_text(knowledge, "mode");
    if (number(knowledge, "schemaVersion", 1., 1.) != 1. || (mode != "fixed" && mode != "adaptive"))
        throw std::invalid_argument("Invalid spatial knowledge mode");
    return mode == "adaptive";
}

bool comparable(const validated_cycle& first, const validated_cycle& current)
{
    if (first.net != current.net || first.arrivals.size() != current.arrivals.size()) return false;
    for (unsigned i = 1; i < first.arrivals.size(); ++i) {
        const auto a = first.arrivals[i] - first.arrivals.front();
        const auto b = current.arrivals[i] - current.arrivals.front();
        const auto roundoff = 8. * std::numeric_limits<double>::epsilon() *
            std::max({1., first.arrivals[i], current.arrivals[i]});
        if (std::abs(a - b) > roundoff) return false;
    }
    return true;
}

spatial_configuration configure_spatial_choice(const Value& input, const Value& metadata,
    const std::vector<itinerary>& fleet, const guiers_coupled::recovery_configuration& recovery,
    const guiers_economy::settings& economy, double end)
{
    using guiers_departure::basis;
    using guiers_economy::unconditional;
    using guiers_spatial::policies;
    const auto& groups = field(input, "opportunities");
    if (number(input, "schemaVersion", 1., 1.) != 1. ||
        !groups.IsArray() || groups.Empty() || groups.Size() > fleet.size() / 4 ||
        !metadata.IsArray() || metadata.Size() != fleet.size())
        throw std::invalid_argument("Invalid spatial choice configuration");
    spatial_configuration config;
    std::map<guiers_spatial::memory_key, validated_cycle> effort;
    std::map<unsigned, std::string> net_zones;
    if (adaptive_mode(input)) {
        const auto& knowledge = field(input, "knowledge");
        config.knowledge.emplace(guiers_spatial::adaptive_knowledge{number(knowledge, "alpha", 0., 1.), {}});
        const auto& initial = field(knowledge, "initial");
        if (!initial.IsArray() || initial.Empty() || initial.Size() > 2 * groups.Size())
            throw std::invalid_argument("Invalid adaptive initial estimates");
        for (const auto& entry : initial.GetArray()) {
            const auto identity = guiers_spatial::memory_key{departure_text(entry, "accountId"), departure_text(entry, "zone")};
            const auto estimate = guiers_spatial::initial_estimate{number(entry, "expectedKg", 0., 1e9),
                departure_text(entry, "provenance")};
            if (!config.knowledge->initial.emplace(identity, estimate).second)
                throw std::invalid_argument("Duplicate adaptive initial estimate");
        }
    }
    config.trip_branches.assign(fleet.size(), unconditional);
    std::vector last(recovery.boat_count, unconditional);
    std::vector terminal(recovery.boat_count, -1.);
    std::vector<std::string> account_ids(recovery.boat_count);
    std::set<std::string> identities, accounts;
    for (const auto& group : groups.GetArray()) {
        const auto boat = index(group, "boat", recovery.boat_count);
        const auto& tariff = economy.boats[boat];
        auto id = departure_text(group, "id");
        auto account = departure_text(group, "accountId");
        const auto day = number(group, "day", 0., end);
        const auto name = departure_text(group, "policy");
        const auto rule = std::ranges::find(policies, name);
        const auto habitual = departure_text(group, "habitual");
        const auto& alternatives = field(group, "alternatives");
        if (!identities.emplace(id).second || day <= terminal[boat] ||
            (!account_ids[boat].empty() && account_ids[boat] != account) ||
            rule == std::end(policies) || (habitual != "A" && habitual != "B") ||
            !alternatives.IsArray() || alternatives.Size() != 2)
            throw std::invalid_argument("Spatial choices require two complete alternatives and separated opportunities");
        if (account_ids[boat].empty() && !accounts.emplace(account).second)
            throw std::invalid_argument("Spatial choices cannot share an account between boats");
        account_ids[boat] = account;
        const auto provenance = departure_text(group, "estimatesSource");
        guiers_spatial::opportunity op{std::move(id), std::move(account), day,
            group.HasMember("minimumCash") ? number(group, "minimumCash", 0., 1e12) : 0.,
            tariff.price, tariff.fraction, static_cast<guiers_spatial::policy>(rule - std::begin(policies)),
            habitual == "A" ? 0U : 1U};
        std::array<unsigned, 2> nets;
        for (unsigned a = 0; a < op.alternatives.size(); ++a) {
            const auto& raw = alternatives[a];
            auto cycle = validate_cycle(field(raw, "trips"), day, boat,
                2 * static_cast<unsigned>(config.opportunities.size()) + a,
                metadata, fleet, recovery, config.trip_branches);
            nets[a] = cycle.net;
            terminal[boat] = std::max(terminal[boat], cycle.finish);
            auto zone = departure_text(raw, "zone");
            double expected_kg;
            auto source = provenance;
            if (config.knowledge) {
                const guiers_spatial::memory_key key{op.account, zone};
                const auto initial = config.knowledge->initial.find(key);
                if (initial == config.knowledge->initial.end())
                    throw std::invalid_argument("Missing adaptive initial estimate for " + op.account + "/" + zone);
                expected_kg = initial->second.kg;
                source = initial->second.provenance;
            } else {
                expected_kg = number(raw, "expectedKg", 0., 1e9);
            }
            if (config.knowledge || input.HasMember("anticipation")) {
                const auto [reference, inserted] = effort.try_emplace(guiers_spatial::memory_key{op.account, zone}, cycle);
                const auto [net_zone, _] = net_zones.try_emplace(cycle.net, zone);
                if (net_zone->second != zone || (!inserted && !comparable(reference->second, cycle)))
                    throw std::invalid_argument("Non-comparable fishing effort for " + op.account + "/" + zone);
            }
            op.alternatives[a] = {std::move(zone),
                {tariff.hourly ? basis::duration : basis::distance, tariff.fuel_price, tariff.rate,
                 cycle.distance, cycle.hours, tariff.trip_cost * cycle.trips.size(), std::move(source)},
                expected_kg, departure_flag(raw, "boatAvailable"),
                departure_flag(raw, "netAvailable"), departure_flag(raw, "institutionalAllowed"),
                std::move(cycle.trips), cycle.finish};
        }
        if (nets[0] == nets[1] || op.alternatives[0].zone == op.alternatives[1].zone)
            throw std::invalid_argument("Spatial alternatives require distinct nets and zones");
        if ((config.knowledge || input.HasMember("anticipation")) && last[boat] != unconditional) {
            const auto& previous = config.opportunities[last[boat]];
            for (const auto& candidate : op.alternatives)
                if (std::ranges::none_of(previous.alternatives, [&](const auto& a) { return a.zone == candidate.zone; }))
                    throw std::invalid_argument("Adaptive opportunities require the same two stable zones per account");
        }
        config.predecessors.push_back(last[boat]);
        last[boat] = static_cast<unsigned>(config.opportunities.size());
        config.accounts.push_back(boat);
        config.opportunities.push_back(std::move(op));
    }
    if (std::ranges::find(config.trip_branches, unconditional) != config.trip_branches.end())
        throw std::invalid_argument("Every spatial itinerary must have an opportunity");
    if (config.knowledge && effort.size() != config.knowledge->initial.size())
        throw std::invalid_argument("Unused adaptive initial estimate");
    if (input.HasMember("anticipation") || input.HasMember("interactions"))
        configure_anticipation(config, field(input, "anticipation"),
            input.HasMember("interactions") ? &field(input, "interactions") : nullptr);
    if (config.selection && recovery.boat_count != 1)
        throw std::invalid_argument("Adaptive model selection requires a single fishing boat");
    return config;
}

bool has_persistent_actor(const Value& choice)
{
    if (!choice.IsObject() || !choice.HasMember("anticipation")) return false;
    if (choice["anticipation"].IsObject() && choice["anticipation"].HasMember("modelSelection")) return true;
    const bool persistent = persistent_mode(choice["anticipation"]);
    if (!choice.HasMember("interactions")) return persistent;
    const auto& settings = field(choice, "interactions");
    if (!settings.IsObject() || !settings.HasMember("accounts")) return persistent;
    const auto& accounts = field(settings, "accounts");
    const auto& opportunities = field(choice, "opportunities");
    if (!accounts.IsArray() || !opportunities.IsArray())
        throw std::invalid_argument("Invalid interaction accounts or opportunities");
    std::map<std::string, bool> modes;
    for (const auto& account : accounts.GetArray())
        if (account.IsObject() && account.HasMember("prospectiveState"))
            modes.emplace(departure_text(account, "accountId"), persistent_mode(account));
    for (const auto& opportunity : opportunities.GetArray()) {
        const auto found = modes.find(departure_text(opportunity, "accountId"));
        if (found == modes.end() ? persistent : found->second) return true;
    }
    return false;
}

#include "guiers-interactive.hpp"
}

int run_guiers_mobility(const Value& request, bool fishing, bool coupled,
                       guiers_interactive::channel* interactive)
{
    const auto started = clock_type::now();
    const auto progress_interval = coupled && !interactive
        ? guiers_budget::read("GUIERS_PROGRESS_STEPS", 0, std::numeric_limits<unsigned>::max()) : 0;
    const auto report_phase = [&](const char* name) {
        if (progress_interval)
            std::cerr << "guiers phase=" << name << " elapsedMs=" << milliseconds(clock_type::now() - started) << '\n';
    };
    report_phase("configuration");
    const auto day_budget = capacity("GUIERS_END_DAY", 100, 365);
    const double end = number(request, "endDay", 1e-6, day_budget);
    const bool truncated = fishing && request.HasMember("allowIncomplete") &&
        request["allowIncomplete"].IsTrue();
    const bool adaptive = request.HasMember("spatialChoice") && adaptive_mode(request["spatialChoice"]);
    const bool partial_cycles = adaptive ||
        (request.HasMember("spatialChoice") && has_persistent_actor(request["spatialChoice"]));
    const double schedule_end = truncated ? static_cast<double>(day_budget) : partial_cycles ? 100. : end;
    const auto& boats = field(request, fishing ? "trips" : "boats");
    const unsigned nets = fishing ? index(request, "netCount", capacity("GUIERS_NETS", 100, 4000) + 1) : 0;
    const auto max_trips = fishing ? capacity("GUIERS_OPERATIONS", 300, 12000) : boat_budget();
    const auto max_models = capacity("GUIERS_NAVIGATION_MODELS", 10100, 900000);
    const auto max_stages = capacity("GUIERS_NAVIGATION_STAGES", 10000, 850000);
    if (number(request, "schemaVersion", 1., 1.) != 1. ||
        !boats.IsArray() || (!fishing && boats.Empty()) || boats.Size() > max_trips)
        throw std::invalid_argument("Invalid mobility version or fleet size");
    unsigned count = boats.Size();
    if (std::size_t(count) + nets > max_models)
        throw run_error("COMPUTATION_LIMIT", guiers_budget::exceeded("navigation models", std::size_t(count) + nets,
            max_models, "GUIERS_NAVIGATION_MODELS"));
    std::vector<itinerary> fleet;
    for (const auto& boat : boats.GetArray()) {
        const auto start = number(boat, "startDay", 0., schedule_end);
        const auto speed = number(boat, "speedKmh", 0.01, 100.);
        const auto& stages = field(boat, "stages");
        if (!stages.IsArray() || stages.Size() > max_models - nets - count)
            throw run_error("COMPUTATION_LIMIT", "Mobility stage budget exceeded");
        count += stages.Size();
        itinerary trip{start, {}};
        auto planned = start;
        for (const auto& stage : stages.GetArray()) {
            double delay;
            if (stage.IsObject() && stage.MemberCount() == 1 && stage.HasMember("waitDay"))
                delay = number(stage, "waitDay", 1e-12, schedule_end);
            else if (stage.IsObject() && stage.MemberCount() == 1) {
                const auto length = number(stage, "lengthM", 1e-6, 1e6);
                delay = length / (24000. * speed);
                trip.distance += length / 1000.;
                trip.hours += length / (1000. * speed);
            }
            else
                throw std::invalid_argument("Invalid mobility stage");
            const auto deadline = planned + delay;
            if (deadline <= planned || deadline > schedule_end)
                throw std::invalid_argument("Mobility stage outside the horizon");
            planned = deadline;
            trip.delays.push_back(delay);
        }
        if (fishing) {
            trip.net = index(boat, "net", nets);
            trip.operation = index(boat, "operation", 3);
            trip.arrival = index(boat, "arrivalStage", stages.Size() + 1);
        }
        fleet.push_back(std::move(trip));
    }
    if (count - boats.Size() > max_stages)
        throw run_error("COMPUTATION_LIMIT", guiers_budget::exceeded("navigation stages", count - boats.Size(),
            max_stages, "GUIERS_NAVIGATION_STAGES"));

    auto config = coupled ? ecology_configuration(request, nets, end) : guiers_coupled::configuration{};
    config.interactive = interactive != nullptr;
    if (coupled && request["ecology"].HasMember("bandDiagnostics")) {
        const auto& diagnostics = request["ecology"]["bandDiagnostics"];
        if (!diagnostics.IsBool())
            throw std::invalid_argument("Invalid quantization band diagnostics request");
        config.band_diagnostics = diagnostics.GetBool();
    }
    if (interactive && request["ecology"].HasMember("observationProbeCell"))
        config.observation_probe_cell = index(request["ecology"], "observationProbeCell",
            static_cast<unsigned>(config.cells.size()));
    if (interactive && (!config.recovery || request.HasMember("economy") ||
        request.HasMember("departurePolicy") || request.HasMember("spatialChoice")))
        throw std::invalid_argument("Interactive sessions require native recovery and a fixed initial programme");
    if (request.HasMember("reservePressure")) {
        if (!fishing || coupled) throw std::invalid_argument("Native reserve calendar has an invalid scope");
        constexpr unsigned guiers_populations = 449;
        config.cells.resize(guiers_populations);
        configure_pressure(config, request["reservePressure"], end);
        config.cells.clear();
        config.pressure.clear();
    }
    std::optional<guiers_economy::settings> economic;
    if (request.HasMember("economy")) {
        if (!config.recovery)
            throw std::invalid_argument("Native economy requires native catch transfers");
        economic.emplace(economy_configuration(request["economy"], config.recovery->boat_count, end));
    }
    std::optional<departure_configuration> departure;
    std::optional<spatial_configuration> spatial;
    if (request.HasMember("departurePolicy")) {
        if (!economic || !economic->reads.empty() || request.HasMember("spatialChoice"))
            throw std::invalid_argument("Departure decision requires native economy with endogenous account readings");
        departure.emplace(configure_departures(request["departurePolicy"], field(request["economy"], "trips"),
            fleet, *config.recovery, end));
    }
    if (request.HasMember("spatialChoice")) {
        if (!economic || !economic->reads.empty())
            throw std::invalid_argument("Spatial choices require native economy with endogenous account readings");
        spatial.emplace(configure_spatial_choice(request["spatialChoice"], field(request["economy"], "trips"),
            fleet, *config.recovery, *economic, end));
    }
    const std::vector<unsigned>* trip_branches = nullptr;
    if (departure) trip_branches = &departure->trip_opportunities;
    if (spatial) trip_branches = &spatial->trip_branches;
    const bool conditional = trip_branches != nullptr;
    const auto added_models = config.model_budget();
    const auto recovery_models = config.recovery ? config.recovery->model_budget(config.shares.size()) : 0;
    const auto recovery_links = config.recovery ? 9 * nets + 7 * config.shares.size() : 0;
    const auto economic_models = economic ?
        1 + 9 * economic->boats.size() + 6 * count + 26 * fleet.size() +
            economic->boats.size() * economic->reads.size() + (spatial ? count : 0) : 0;
    const auto economic_links = economic_models * 3;
    const auto memory_models = adaptive ? 22 * spatial->opportunities.size() + fleet.size() : 0;
    const bool anticipative = spatial && !spatial->experiments.empty();
    const auto anticipation_models = anticipative ?
        (10 + (spatial->selection ? guiers_spatial::choices::selection_models : 0)) * spatial->opportunities.size() + fleet.size() : 0;
    const auto decision_models = memory_models + anticipation_models + (departure ? 1 + 12 * departure->candidates.size() + count + fleet.size() :
        spatial ? 1 + 26 * spatial->opportunities.size() + fleet.size() : 0);
    const auto decision_links = 3 * decision_models;
    irt::simulation_reserve_definition reserve;
    if (fishing) reserve.hsms = static_cast<int>(nets);
    irt::simulation sim{reserve};
    const auto model_slots = count + nets + added_models + recovery_models + economic_models + decision_models;
    const auto connection_slots = count + nets + config.connection_budget(added_models) + recovery_links + economic_links + decision_links;
    if (progress_interval)
        std::cerr << "guiers modelSlots=" << model_slots << " connectionSlots=" << connection_slots << '\n';
    report_phase("reserve-models");
    if (!sim.grow_models_to(model_slots))
        throw run_error("MEMORY_LIMIT", "Reserve " + std::to_string(model_slots) + " mobility model slots");
    report_phase("reserve-connections");
    if (!sim.grow_connections_to(connection_slots))
        throw run_error("MEMORY_LIMIT", "Reserve " + std::to_string(connection_slots) + " mobility connection slots");
    report_phase("navigation-graph");
    const auto engine_end = interactive ? static_cast<double>(day_budget) : end;
    sim.limits.set_bound(0., std::nextafter(engine_end, std::numeric_limits<double>::infinity()));
    std::map<irt::model_id, std::pair<unsigned, unsigned>> watches;
    std::map<irt::model_id, unsigned> net_watches;
    std::vector<irt::model_id> net_ids;
    for (unsigned i = 0; i < nets; ++i) {
        auto& machine = sim.hsms.alloc();
        configure_net(machine, coupled);
        auto& wrapper = sim.alloc<irt::hsm_wrapper>();
        const auto id = sim.get_id(wrapper);
        sim.parameters[id].set_hsm_wrapper(irt::ordinal(sim.hsms.get_id(machine)));
        net_ids.push_back(id);
        net_watches.emplace(id, i);
    }
    for (unsigned boat_index = 0; boat_index < fleet.size(); ++boat_index) {
        auto& trip = fleet[boat_index];
        auto previous = conditional ? sim.get_id(sim.alloc<irt::event_operator>()) :
            sim.get_id(sim.alloc<irt::constant>());
        trip.departure = previous;
        if (economic) trip.stages.push_back(previous);
        if (!conditional) sim.parameters[previous].set_constant(boat_index + 1., trip.start);
        watches.emplace(previous, std::pair{boat_index, 0U});
        auto arrival = previous;

        for (unsigned i = 0; i < trip.delays.size(); ++i) {
            auto& stage = sim.alloc<irt::queue>();
            const auto id = sim.get_id(stage);
            if (economic) trip.stages.push_back(id);
            sim.parameters[id].set_queue(trip.delays[i]);
            if (!economic) sim.parameters[id].set_queue_fifo(irt::fifo_overflow::error, 1);
            require_native(sim.connect(sim.models.get(previous), 0, irt::get_model(stage), 0),
                           "INITIALIZATION_ERROR", "Connect mobility stage");
            watches.emplace(id, std::pair{boat_index, i + 1});
            if (i + 1 == trip.arrival)
                arrival = id;
            previous = id;
        }
        if (fishing)
            require_native(sim.connect(sim.models.get(arrival), 0,
                                       sim.models.get(net_ids[trip.net]), trip.operation),
                           "INITIALIZATION_ERROR", "Connect arrival to fishing net");
    }
    std::optional<guiers_coupled::graph> ecology;
    const bool interactions = spatial && spatial->interactions;
    const bool model_selection = spatial && spatial->selection.has_value();
    const bool trace_phases = interactions || model_selection;
    const auto before_graph = trace_phases ? clock_type::now() : clock_type::time_point{};
    report_phase("ecological-graph");
    if (coupled) ecology.emplace(sim, config, engine_end, net_ids);
    const auto graph_construction_ms = trace_phases ? milliseconds(clock_type::now() - before_graph) : 0.;
    std::optional<guiers_departure::decisions> decisions;
    std::optional<guiers_spatial::choices> choices;
    std::vector<irt::model_id> openings;
    if (departure) {
        decisions.emplace(sim, departure->rule);
        for (unsigned i = 0; i < departure->candidates.size(); ++i) {
            const auto index = decisions->add(departure->candidates[i], economic->boats[departure->accounts[i]].initial,
                departure->predecessors[i] != guiers_economy::unconditional);
            openings.push_back(decisions->authorized(index));
            for (const auto trip : departure->candidates[i].trips)
                decisions->gate(index, fleet[trip].stages.front(), trip + 1., fleet[trip].start);
        }
    }
    if (spatial) {
        choices.emplace(sim, spatial->knowledge, spatial->interactions, spatial->selection);
        for (unsigned i = 0; i < spatial->opportunities.size(); ++i) {
            const auto& op = spatial->opportunities[i];
            const auto index = choices->add(op, economic->boats[spatial->accounts[i]].initial,
                spatial->predecessors[i] != guiers_economy::unconditional,
                anticipative ? &spatial->experiments[i] : nullptr);
            for (unsigned a = 0; a < op.alternatives.size(); ++a) {
                openings.push_back(choices->authorized(index, a));
                for (const auto trip : op.alternatives[a].trips)
                    choices->gate(index, a, fleet[trip].stages.front(), trip + 1., fleet[trip].start);
            }
        }
    }
    std::optional<guiers_economy::accounts> accounts;
    if (economic) {
        auto operations = economic_operations(field(request["economy"], "trips"), boats,
            fleet, ecology.value(), config.recovery.value());
        if (conditional)
            for (auto& op : operations) op.opportunity = (*trip_branches)[op.trip];
        accounts.emplace(sim, *economic, std::move(operations), openings);
        if (departure)
            for (unsigned i = 0; i < departure->predecessors.size(); ++i) {
                const auto previous = departure->predecessors[i];
                if (previous != guiers_economy::unconditional)
                    decisions->follow(i, previous, accounts->completion(previous));
            }
        if (spatial) {
            std::vector<std::array<irt::model_id, 2>> learned;
            if (adaptive)
                for (unsigned i = 0; i < spatial->opportunities.size(); ++i) {
                    std::array<irt::model_id, 2> ready;
                    for (unsigned a = 0; a < ready.size(); ++a) {
                        const auto branch = 2 * i + a;
                        ready[a] = choices->learn(i, a, accounts->completion(branch), accounts->cycle_recoveries(branch));
                    }
                    learned.push_back(ready);
                }
            else if (anticipative)
                for (unsigned i = 0; i < spatial->opportunities.size(); ++i)
                    for (unsigned a = 0; a < 2; ++a) {
                        const auto branch = 2 * i + a;
                        choices->observe_return(i, a, accounts->completion(branch), accounts->cycle_recoveries(branch));
                    }
            for (unsigned i = 0; i < spatial->predecessors.size(); ++i) {
                const auto previous = spatial->predecessors[i];
                if (previous == guiers_economy::unconditional) continue;
                if (adaptive) {
                    choices->carry(i, previous);
                    choices->follow(i, previous, learned[previous][0], learned[previous][1]);
                } else {
                    choices->follow(i, previous, accounts->completion(2 * previous), accounts->completion(2 * previous + 1));
                }
            }
        }
        accounts->reserve_runtime(static_cast<unsigned>(recovery_models + decision_models));
    }
    const auto construction_ms = milliseconds(clock_type::now() - started);
    report_phase("initialize");
    const auto before_initialization = clock_type::now();
    std::optional<guiers_checkpoint::dump> checkpoint;
    if (interactive && guiers_interactive::text(interactive->command, "type") == "restoreSnapshot") {
        checkpoint.emplace(guiers_interactive::snapshot_path(interactive->command["parameters"]));
        checkpoint->restore(sim);
    } else {
        require_native(sim.initialize(), "INITIALIZATION_ERROR", "Initialize mobility fleet");
    }
    const auto initialization_ms = milliseconds(clock_type::now() - before_initialization);
    report_phase("observers");
    if (ecology) ecology->start();
    if (accounts) accounts->start();
    if (decisions) decisions->start();
    if (choices) choices->start();
    for (const auto& [id, _] : watches)
        require_native(sim.watch(id), "OBSERVATION_ERROR", "Watch mobility output");
    for (const auto& [id, _] : net_watches)
        require_native(sim.watch(id), "OBSERVATION_ERROR", "Watch fishing net output");

    std::vector<emission> emissions;
    emissions.reserve(count);
    std::vector<emission> net_emissions;
    guiers_interactive::mechanics native_clock;
    auto& [steps, same_date_steps, maximum_date_steps, previous_date, operation_at_date, last_native_day] = native_clock;
    clock_type::duration collection{};
    clock_type::duration execution{}, protocol_collection{};
    const auto loop_start = clock_type::now();
    report_phase("advance");
    const auto max_steps = capacity("GUIERS_PHYSICAL_STEPS", 500'000,
                                    std::numeric_limits<unsigned>::max());
    std::vector<unsigned> emitted_stages(fleet.size(), 0);
    std::vector<bool> authorized(openings.size(), false);
    auto resolve = [&](unsigned branch, bool allowed) {
        authorized[branch] = allowed;
        accounts->verdict(branch, allowed);
    };
    const auto advance = [&](double target, unsigned bag_budget) {
    unsigned bags = 0;
    while (sim.next_time() <= target || (ecology && ecology->next_sample() <= target)) {
        if (bags >= bag_budget && last_native_day && sim.next_time() > *last_native_day)
            return *last_native_day;
        if (ecology && ecology->next_sample() < sim.next_time()) {
            ecology->sample(ecology->next_sample());
            continue;
        }
        if (!ecology && ++steps > count + (fishing ? fleet.size() : 0))
            throw run_error("COMPUTATION_LIMIT", "Mobility scheduler budget exceeded");
        if (ecology) {
            const auto date = sim.next_time();
            same_date_steps = date == previous_date ? same_date_steps + 1 : 1;
            maximum_date_steps = std::max(maximum_date_steps, same_date_steps);
            previous_date = date;
            if (ecology->steps >= max_steps)
                throw run_error("COMPUTATION_LIMIT", guiers_budget::exceeded("scheduler steps", std::size_t(ecology->steps) + 1,
                    max_steps, "GUIERS_PHYSICAL_STEPS") + " at day " + std::to_string(date));
            if (same_date_steps > 2'000)
                throw run_error("COMPUTATION_LIMIT", "Runner exceeded 2000 microsteps at day " + std::to_string(date));
        }
        const auto before_run = conditional ? clock_type::now() : clock_type::time_point{};
        require_native(sim.run(), "EXECUTION_ERROR", "Advance mobility fleet");
        if (interactive) { last_native_day = sim.current_time(); ++bags; }
        const auto before_collection = clock_type::now();
        if (conditional) execution += before_collection - before_run;
        if (ecology && !sim.watched_events().empty()) ++steps;
        for (const auto& event : sim.watched_events()) {
            if (const auto net = net_watches.find(event.mdl); net != net_watches.end()) {
                if (event.port < 0 || event.port >= 3 ||
                    event.value != (coupled && event.port == 2 ? 0. : 1.) ||
                    (!interactive && net_emissions.size() >= fleet.size()))
                    throw run_error("OBSERVATION_ERROR", "Invalid fishing net output");
                net_emissions.push_back({event.t, net->second, static_cast<unsigned>(event.port), event.mdl});
                if (ecology) ecology->operation(net->second, static_cast<unsigned>(event.port), event.t);
                operation_at_date = true;
                continue;
            }
            const auto [boat, stage] = watches.at(event.mdl);
            if (event.port != 0 || event.value != boat + 1. || (!interactive && emissions.size() >= count))
                throw run_error("OBSERVATION_ERROR", "Invalid mobility output");
            if (conditional && (!authorized[(*trip_branches)[boat]] || emitted_stages[boat]++ != stage))
                throw run_error("DEPARTURE_PROTOCOL", "Mobility emission without a prior unique activation");
            if (trace_phases && stage == 0)
                choices->departed((*trip_branches)[boat], boat, event.t, same_date_steps);
            emissions.push_back({event.t, boat, stage, event.mdl});
        }
        sim.clear_watched_events();
        collection += clock_type::now() - before_collection;
        if (ecology) {
            const auto before_protocol = conditional ? clock_type::now() : clock_type::time_point{};
            ecology->step();
            if (progress_interval && ecology->steps % progress_interval == 0) {
                std::cerr << "guiers elapsedMs=" << milliseconds(clock_type::now() - started) << ' ';
                ecology->report_progress(std::cerr, sim.current_time(), same_date_steps);
                std::cerr << '\n';
            }
            if (accounts) {
                if (decisions) decisions->step(same_date_steps, resolve);
                if (choices)
                    choices->step(same_date_steps, [&](unsigned index, unsigned selected) {
                        resolve(2 * index, selected == 1);
                        resolve(2 * index + 1, selected == 2);
                    }, before_collection - before_run);
                accounts->step();
                if (sim.next_time() > previous_date) {
                    accounts->close(previous_date);
                    if (decisions) decisions->close(previous_date);
                    if (choices) choices->close(previous_date);
                }
            }
            if (conditional) protocol_collection += clock_type::now() - before_protocol;
            if (sim.next_time() > previous_date &&
                (operation_at_date || ecology->next_sample() == previous_date)) {
                ecology->sample(previous_date);
                operation_at_date = false;
            }
        }
    }
    return target;
    };
    if (interactive) {
        return run_interactive_session(*interactive, sim, *ecology, config, fleet, emissions,
            net_emissions, native_clock, engine_end, advance, started, checkpoint ? &*checkpoint : nullptr);
    }
    advance(end, std::numeric_limits<unsigned>::max());
    report_phase("finalize");
    const auto loop_ms = milliseconds(clock_type::now() - loop_start);
    auto expected_emissions = count;
    auto expected_net_emissions = fleet.size();
    if (conditional || truncated) {
        expected_emissions = 0;
        expected_net_emissions = 0;
        std::set<std::tuple<double, unsigned, unsigned>> expected;
        for (unsigned i = 0; i < fleet.size(); ++i) {
            if (conditional && !authorized[(*trip_branches)[i]]) continue;
            const auto& trip = fleet[i];
            if (trip.start > end) continue;
            auto arrival = trip.start;
            auto date = trip.start;
            ++expected_emissions;
            for (unsigned j = 0; j < trip.delays.size(); ++j) {
                date += trip.delays[j];
                if (j + 1 == trip.arrival) arrival = date;
                if (date <= end) ++expected_emissions;
            }
            if (arrival <= end) {
                ++expected_net_emissions;
                expected.emplace(arrival, trip.net, trip.operation);
            }
        }
        for (const auto& item : net_emissions)
            if (expected.erase({item.day, item.boat, item.stage}) != 1)
                throw run_error("DEPARTURE_PROTOCOL", "Unexpected physical operation on a net");
        if (!expected.empty())
            throw run_error("DEPARTURE_PROTOCOL", "Missing authorized physical operation on a net");
    }
    if (emissions.size() != expected_emissions)
        throw run_error("OBSERVATION_ERROR", "Missing mobility emissions");
    if (fishing && net_emissions.size() != expected_net_emissions)
        throw std::invalid_argument("A fishing net did not accept its operation");
    if (ecology) ecology->finish();
    if (accounts) accounts->finish(partial_cycles ? end : std::numeric_limits<double>::infinity());
    if (decisions) decisions->finish();
    if (choices) choices->close(end);
    const auto finalization_start = clock_type::now();
    if (!economic && !truncated) {
        // The complete, unconditional itinerary has one message per stage.
        // Release its empty queues together before finalize() would return
        // them one at a time to the data array's sorted free list.
        for (const auto& fifo : sim.dated_messages)
            if (!fifo.empty()) throw run_error("OBSERVATION_ERROR", "Unprocessed mobility stage at finalization");
        sim.dated_messages.clear();
    }
    require_native(sim.finalize(), "EXECUTION_ERROR", "Finalize mobility fleet");
    const auto finalization_ms = milliseconds(clock_type::now() - finalization_start);
    const auto native_ms = milliseconds(clock_type::now() - started);
    std::ranges::sort(emissions, [](const emission& a, const emission& b) {
        return std::tie(a.day, a.boat, a.stage) < std::tie(b.day, b.boat, b.stage);
    });

    const auto serialization_start = clock_type::now();
    report_phase("serialize");
    guiers_output_stream output;
    rapidjson::Writer<guiers_output_stream> writer(output);
    writer.StartObject();
    writer.Key("schemaVersion"); writer.Uint(1);
    writer.Key("source"); writer.String("irritator-native");
    if (config.pressure_version) { writer.Key("pressureVersion"); writer.Uint(1); }
    writer.Key("observation"); writer.String(fishing ? "constant-queue-hsm-output-watch" : "constant-queue-output-watch");
    writer.Key("nativeModels"); writer.Uint(count + nets);
    writer.Key("nativeSteps"); writer.Uint(steps);
    writer.Key("nativeMs"); writer.Double(native_ms);
    writer.Key("collectionMs"); writer.Double(milliseconds(collection));
    writer.Key("constructionMs"); writer.Double(construction_ms);
    if (!conditional) { writer.Key("initializationMs"); writer.Double(initialization_ms); }
    writer.Key("simulationMs"); writer.Double(loop_ms);
    writer.Key("finalizationMs"); writer.Double(finalization_ms);
    writer.Key("maximumMicrostepsAtDate"); writer.Uint(maximum_date_steps);
    auto write_emissions = [&](const char* key, const std::vector<emission>& events) {
        writer.Key(key); writer.StartArray();
        for (const auto& event : events) {
            writer.StartArray();
            writer.Double(event.day);
            writer.Uint(event.boat);
            writer.Uint(event.stage);
            const auto id = std::to_string(irt::ordinal(event.native_id));
            writer.String(id.c_str());
            writer.EndArray();
        }
        writer.EndArray();
    };
    write_emissions("emissions", emissions);
    if (fishing) {
        std::ranges::sort(net_emissions, [](const emission& a, const emission& b) {
            return std::tie(a.day, a.boat, a.stage) < std::tie(b.day, b.boat, b.stage);
        });
        write_emissions("netEmissions", net_emissions);
    }
    if (ecology) {
        ecology->model_count += count + nets;
        ecology->connection_count += count;
        ecology->write(writer);
    }
    if (accounts) {
        writer.Key("economicConstructionMs"); writer.Double(construction_ms);
        if (trace_phases) {
            writer.Key("physicalGraphConstructionMs"); writer.Double(graph_construction_ms);
        }
        writer.Key("maximumDateSteps"); writer.Uint(maximum_date_steps);
        accounts->write(writer);
    }
    if (conditional) {
        writer.Key("initializationMs"); writer.Double(milliseconds(loop_start - started) - construction_ms);
        if (model_selection) { writer.Key("globalInitializationMs"); writer.Double(initialization_ms); }
        writer.Key("executionMs"); writer.Double(milliseconds(execution));
        writer.Key("protocolCollectionMs"); writer.Double(milliseconds(protocol_collection));
        writer.Key("simulationLoopMs"); writer.Double(loop_ms);
    }
    if (decisions) decisions->write(writer);
    if (choices) choices->write(writer);
    writer.Key("serializationMs"); writer.Double(milliseconds(clock_type::now() - serialization_start - output.transmission));
    writer.Key("stdoutWriteMs"); writer.Double(milliseconds(output.transmission));
    writer.EndObject();
    output.Put('\n');
    output.Flush();
    report_phase("release");
    return 0;
}

int run_guiers_interactive(std::size_t input_limit)
{
    guiers_interactive::channel channel(input_limit);
    if (!channel.receive()) throw std::invalid_argument("Missing interactive initialization");
    const auto type = guiers_interactive::text(channel.command, "type");
    if (type != "initialize" && type != "restoreSnapshot")
        throw std::invalid_argument("The first interactive command must initialize");
    const auto& parameters = field(channel.command, "parameters");
    if (type == "restoreSnapshot")
        guiers_interactive::fields(parameters, {"native", "horizonDay", "manualHorizon", "path"});
    else
        guiers_interactive::fields(parameters, {"native", "horizonDay", "manualHorizon"});
    return run_guiers_mobility(field(parameters, "native"), true, true, &channel);
}

int run_guiers_mobility(const Value& request, bool fishing, bool coupled)
{
    return run_guiers_mobility(request, fishing, coupled, nullptr);
}
