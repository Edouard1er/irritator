#pragma once

// A session keeps the mobility function's complete native state on its stack.
// Only the line protocol crosses the process boundary.
namespace guiers_interactive {
using rapidjson::Document;
using rapidjson::Value;

inline void unique_keys(const Value& value, unsigned depth = 0)
{
    if (depth > 64) throw std::invalid_argument("Interactive JSON nesting too deep");
    if (value.IsObject()) {
        std::set<std::string_view> keys;
        for (const auto& member : value.GetObject()) {
            if (!keys.emplace(member.name.GetString(), member.name.GetStringLength()).second)
                throw std::invalid_argument("Duplicate interactive JSON key");
            unique_keys(member.value, depth + 1);
        }
    } else if (value.IsArray()) {
        for (const auto& item : value.GetArray()) unique_keys(item, depth + 1);
    }
}

inline bool read(Document& document, std::size_t limit)
{
    std::string line;
    for (auto c = std::cin.get(); c != EOF && c != '\n'; c = std::cin.get()) {
        if (line.size() == limit) throw std::invalid_argument("Interactive JSON line exceeds configured byte budget");
        line.push_back(static_cast<char>(c));
    }
    if (line.empty() && std::cin.eof()) return false;
    if (line.find('\0') != std::string::npos) throw std::invalid_argument("NUL in interactive JSON");
    document.Parse<rapidjson::kParseValidateEncodingFlag | rapidjson::kParseIterativeFlag |
                   rapidjson::kParseFullPrecisionFlag>(line.data(), line.size());
    if (document.HasParseError()) throw std::invalid_argument("Invalid interactive JSON");
    unique_keys(document);
    return true;
}

inline void fields(const Value& row, std::initializer_list<const char*> allowed)
{
    if (!row.IsObject() || row.MemberCount() != allowed.size() ||
        !std::ranges::all_of(allowed, [&](auto key) { return row.HasMember(key); }))
        throw std::invalid_argument("Unexpected interactive fields");
}

inline std::string_view text(const Value& row, const char* key)
{
    const auto& value = field(row, key);
    if (!value.IsString() || !value.GetStringLength() || value.GetStringLength() > 100)
        throw std::invalid_argument("Invalid interactive identifier or command");
    return {value.GetString(), value.GetStringLength()};
}

class channel {
public:
    explicit channel(std::size_t limit) : m_limit(limit) {}

    bool receive()
    {
        if (!read(command, m_limit)) return false;
        fields(command, {"schemaVersion", "sessionId", "commandId", "sequence", "type", "parameters"});
        const auto id = text(command, "sessionId");
        const auto command_id = text(command, "commandId");
        if (number(command, "schemaVersion", 1., 1.) != 1. ||
            !command["sequence"].IsUint() || command["sequence"].GetUint() != sequence + 1 ||
            (sequence && id != session) || !m_ids.emplace(command_id).second)
            throw std::invalid_argument("Unexpected session, duplicate command or invalid sequence");
        if (!sequence) session = id;
        ++sequence;
        return true;
    }

    template<class Writer>
    void begin(Writer& writer, const char* state, double day, double horizon,
               std::optional<double> last, double next, double active_ms) const
    {
        writer.StartObject();
        writer.Key("schemaVersion"); writer.Uint(1);
        writer.Key("sessionId"); writer.String(session.c_str());
        const auto id = text(command, "commandId");
        writer.Key("commandId"); writer.String(id.data(), static_cast<unsigned>(id.size()));
        writer.Key("sequence"); writer.Uint(sequence);
        const auto type = text(command, "type");
        writer.Key("type"); writer.String(type.data(), static_cast<unsigned>(type.size()));
        writer.Key("state"); writer.String(state);
        writer.Key("simulatedDay"); writer.Double(day);
        writer.Key("horizonDay"); writer.Double(horizon);
        writer.Key("lastNativeDay"); if (last) writer.Double(*last); else writer.Null();
        writer.Key("nextNativeDay"); if (std::isfinite(next)) writer.Double(next); else writer.Null();
        writer.Key("calculationMs"); writer.Double(active_ms);
    }

    Document command;
    unsigned sequence = 0;

private:
    std::size_t m_limit;
    std::string session;
    std::set<std::string> m_ids;
};

struct cycle {
    unsigned net;
    double start;
    double pose;
    double remove;
    double finish;
    double offset = 0.;
    double removal_delay = 0.;
    bool added = false;
    std::vector<unsigned> trips;
    void checkpoint(auto& archive) { archive(net, start, pose, remove, finish, offset, removal_delay, added, trips); }
};

inline std::filesystem::path snapshot_path(const Value& parameters)
{
    const auto& value = field(parameters, "path");
    if (!value.IsString() || !value.GetStringLength())
        throw std::invalid_argument("Chemin de l’instantané natif invalide.");
    const std::string_view path(value.GetString(), value.GetStringLength());
    if (path.find('\0') != std::string_view::npos)
        throw std::invalid_argument("Chemin de l’instantané natif invalide.");
    return std::filesystem::u8path(path);
}

struct mechanics {
    unsigned steps{}, same_date_steps{}, maximum_date_steps{};
    double previous_date = -1.;
    bool operation_at_date = false;
    std::optional<double> last_native_day;

    void checkpoint(auto& archive)
    {
        bool has_last = last_native_day.has_value();
        double last = last_native_day.value_or(0.);
        archive(steps, same_date_steps, maximum_date_steps, previous_date, operation_at_date, has_last, last);
        if constexpr (std::remove_reference_t<decltype(archive)>::reading)
            last_native_day = has_last ? std::optional(last) : std::nullopt;
    }
};

struct ecological_setting {
    unsigned cell;
    bool capacity;
    double value;
    void checkpoint(auto& archive) { archive(cell, capacity, value); }
};

struct rate_setting {
    unsigned index;
    bool diffusion;
    double value;
    void checkpoint(auto& archive) { archive(index, diffusion, value); }
};

inline std::vector<cycle> cycles_for(const std::vector<itinerary>& fleet, std::size_t nets)
{
    std::vector<std::vector<std::pair<double, unsigned>>> arrivals(nets);
    for (unsigned i = 0; i < fleet.size(); ++i) {
        const auto& trip = fleet[i];
        auto arrival = trip.start;
        for (unsigned j = 0; j < trip.arrival; ++j) arrival += trip.delays[j];
        arrivals[trip.net].emplace_back(arrival, i);
    }
    std::vector<cycle> cycles;
    for (unsigned net = 0; net < nets; ++net) {
        auto& rows = arrivals[net];
        std::ranges::sort(rows);
        std::optional<cycle> active;
        for (const auto& [arrival, id] : rows) {
            const auto& trip = fleet[id];
            if (trip.operation == 0 && !active)
                active.emplace(cycle{net, trip.start, arrival, 0., trip.start, 0., 0., false, {}});
            else if (trip.operation == 0 || !active)
                throw std::invalid_argument("Interactive net has an inconsistent sequence of operations");
            active->start = std::min(active->start, trip.start);
            auto finish = trip.start;
            for (const auto delay : trip.delays) finish += delay;
            active->finish = std::max(active->finish, finish);
            active->trips.push_back(id);
            if (trip.operation == 2) {
                active->remove = arrival;
                cycles.push_back(std::move(*active));
                active.reset();
            }
        }
        if (active) throw std::invalid_argument("An interactive cycle needs a planned removal");
    }
    return cycles;
}

template<class Advance>
int run_interactive_session(channel& protocol, irt::simulation& sim, guiers_coupled::graph& ecology,
    const guiers_coupled::configuration& config, const std::vector<itinerary>& fleet,
    std::vector<emission>& emissions, std::vector<emission>& net_emissions, mechanics& clock,
    double limit, Advance advance, clock_type::time_point started, guiers_checkpoint::dump* checkpoint)
{
    const auto& beneficiaries = config.recovery->net_boats;
    auto cycles = cycles_for(fleet, beneficiaries.size());
    std::vector<bool> disabled(cycles.size()), strict(config.cells.size());
    std::vector<double> pressure(config.cells.size(), 1.);
    std::map<std::pair<unsigned, bool>, double> ecological_changes;
    std::map<std::pair<unsigned, bool>, double> rate_changes;
    std::vector<std::vector<unsigned>> net_cells(beneficiaries.size());
    std::vector<double> nominal_length(beneficiaries.size());
    for (const auto& share : config.shares) {
        net_cells[share.net].push_back(share.cell);
        nominal_length[share.net] += share.length;
    }
    const auto nominal_effort = [&](double at) {
        std::vector<double> opened(beneficiaries.size(), -1.);
        double effort = 0.;
        for (const auto& event : net_emissions) {
            auto& start = opened[event.boat];
            if (event.stage == 0) start = event.day;
            else if (event.stage == 2 && start >= 0.) {
                effort += nominal_length[event.boat] * (event.day - start);
                start = -1.;
            }
        }
        for (std::size_t i = 0; i < opened.size(); ++i)
            if (opened[i] >= 0.) effort += nominal_length[i] * (at - opened[i]);
        return 24. * effort;
    };
    double day = 0.;
    double horizon = number(protocol.command["parameters"], "horizonDay", 1e-6, limit);
    const auto& manual_value = field(protocol.command["parameters"], "manualHorizon");
    if (!manual_value.IsBool()) throw std::invalid_argument("Invalid manual horizon");
    bool manual = manual_value.GetBool();
    std::size_t first_move = 0, first_operation = 0, first_transfer = 0;
    std::vector<bool> travelling(fleet.size()), immersed(beneficiaries.size());
    double active_ms = milliseconds(clock_type::now() - started);
    const char* state = "initialized";
    bool terminal = false;
    const auto collectors = [&](auto& archive) {
        std::vector<ecological_setting> settings;
        std::vector<rate_setting> rates;
        if constexpr (!std::remove_reference_t<decltype(archive)>::reading) {
            for (const auto& [key, value] : ecological_changes)
                settings.push_back({key.first, key.second, value});
            for (const auto& [key, value] : rate_changes)
                rates.push_back({key.first, key.second, value});
        }
        archive(day, horizon, manual, active_ms, disabled, strict, pressure, cycles, settings, rates,
                first_move, first_operation, first_transfer, travelling, immersed, clock, emissions, net_emissions);
        ecology.checkpoint(archive);
        if constexpr (std::remove_reference_t<decltype(archive)>::reading) {
            for (const auto& setting : settings)
                ecological_changes.emplace(std::pair{setting.cell, setting.capacity}, setting.value);
            for (const auto& rate : rates)
                rate_changes.emplace(std::pair{rate.index, rate.diffusion}, rate.value);
        }
    };
    if (checkpoint) {
        auto reader = checkpoint->collectors();
        guiers_checkpoint::fields archive{reader};
        collectors(archive);
        if (!reader.ok() || reader.remaining() || !std::isfinite(day) || !std::isfinite(horizon) ||
            day < 0. || day > horizon || horizon > limit || sim.next_time() <= day ||
            !clock.last_native_day || *clock.last_native_day != sim.current_time() ||
            *clock.last_native_day > day || ecology.last_sample_day() != day ||
            travelling.size() != fleet.size() || immersed.size() != beneficiaries.size() ||
            first_move != emissions.size() || first_operation != net_emissions.size() ||
            first_transfer != ecology.transfer_count() ||
            pressure.size() != config.cells.size() || strict.size() != pressure.size() ||
            !std::ranges::all_of(emissions, [&](const emission& item) {
                return item.boat < fleet.size() && item.stage <= fleet[item.boat].delays.size() &&
                       item.day >= 0. && item.day <= day;
            }) || !std::ranges::all_of(net_emissions, [&](const emission& item) {
                return item.boat < beneficiaries.size() && item.stage < 3 &&
                       item.day >= 0. && item.day <= day;
            }) ||
            cycles.size() != disabled.size() || !std::ranges::all_of(cycles, [&](const cycle& item) {
                return item.net < beneficiaries.size() && std::ranges::all_of(item.trips, [&](unsigned trip) {
                    return trip < fleet.size() && fleet[trip].net == item.net;
                });
            }))
            throw run_error("SNAPSHOT_ERROR", "Incoherent Guiers calendar or collector state");
        ecology.verify_checkpoint(day);
        checkpoint->release();
        state = "suspended";
    }
    do {
        const auto began = clock_type::now();
        const auto type = text(protocol.command, "type");
        const auto& parameters = protocol.command["parameters"];
        std::string diagnostic;
        bool reached = true, changed = false;
        try {
            if (protocol.sequence == 1 && !checkpoint) {
                day = advance(0., std::numeric_limits<unsigned>::max());
            } else if (protocol.sequence == 1 && checkpoint) {
                reached = true;
            } else if (type == "saveSnapshot") {
                fields(parameters, {"path"});
                if (sim.next_time() <= day || ecology.last_sample_day() != day)
                    throw std::invalid_argument("L’observation doit viser une date physique fermée.");
                try {
                    irt::binary_writer writer;
                    guiers_checkpoint::fields archive{writer};
                    collectors(archive);
                    guiers_checkpoint::save(snapshot_path(parameters), sim, writer);
                } catch (const std::exception& error) {
                    throw std::invalid_argument(error.what());
                }
            } else if (type == "advanceUntil" || type == "advanceNextEvent") {
                fields(parameters, {"day", "maxBags"});
                auto target = number(parameters, "day", day, limit);
                if (type == "advanceNextEvent") {
                    if (!std::isfinite(sim.next_time()))
                        throw std::invalid_argument("Aucun événement natif à venir.");
                    target = sim.next_time();
                }
                if (target > horizon && !manual) throw std::invalid_argument("La date cible dépasse l’horizon courant.");
                const auto bags = index(parameters, "maxBags", std::numeric_limits<unsigned>::max());
                if (!bags) throw std::invalid_argument("Le budget d’un segment doit être positif.");
                horizon = std::max(target, horizon);
                day = advance(target, bags);
                reached = day == target;
                state = "suspended";
            } else if (type == "extendHorizon") {
                fields(parameters, {"day"});
                const auto requested = number(parameters, "day", horizon, limit);
                if (requested <= horizon) throw std::invalid_argument("La prolongation doit augmenter l’horizon.");
                horizon = requested;
            } else if (type == "validateIntervention" || type == "applyIntervention") {
                fields(parameters, {"actions"});
                const auto& actions = field(parameters, "actions");
                if (!actions.IsArray() || actions.Empty()) throw std::invalid_argument("La décision doit comporter une action.");
                auto next_pressure = pressure;
                auto next_strict = strict;
                auto next_disabled = disabled;
                auto next_cycles = cycles;
                auto next_ecology = ecological_changes;
                auto next_rates = rate_changes;
                std::set<std::pair<unsigned, bool>> edited_ecology;
                std::set<std::pair<unsigned, bool>> edited_rates;
                std::set<unsigned> edited_cells, edited_boats;
                for (const auto& action : actions.GetArray()) {
                    const auto kind = text(action, "kind");
                    if (kind == "diffusionFactor" || kind == "catchability") {
                        fields(action, {"kind", "index", "value"});
                        const bool diffusion = kind == "diffusionFactor";
                        const auto selected = index(action, "index", static_cast<unsigned>(
                          diffusion ? config.edges.size() : config.shares.size()));
                        const auto key = std::pair{selected, diffusion};
                        if (!edited_rates.insert(key).second)
                            throw std::invalid_argument("Le paramètre figure deux fois dans la décision.");
                        auto maximum = 1.;
                        if (diffusion) {
                            const auto base = config.edges[selected].conductance;
                            maximum = base > 0. ? 1e3 / base : std::numeric_limits<double>::max();
                        }
                        next_rates[key] = number(action, "value", 0., maximum);
                        continue;
                    }
                    if (kind == "growth" || kind == "capacity") {
                        fields(action, {"kind", "cell", "value"});
                        const auto cell = index(action, "cell", static_cast<unsigned>(config.cells.size()));
                        const bool changing_capacity = kind == "capacity";
                        if (config.cells[cell].growth == 0.)
                            throw std::invalid_argument("La maille ne possède pas de modèle de réaction initialisé.");
                        const auto key = std::pair{cell, changing_capacity};
                        if (!edited_ecology.insert(key).second)
                            throw std::invalid_argument("Un paramètre écologique ne peut être modifié deux fois dans une décision.");
                        next_ecology[key] = number(action, "value", changing_capacity ? .01 : 0.,
                            changing_capacity ? 1e5 : 10.);
                        continue;
                    }
                    if (kind == "redistributeCycle") {
                        fields(action, {"kind", "net", "fromDay", "destinationNet"});
                        const auto net = index(action, "net", static_cast<unsigned>(beneficiaries.size()));
                        const auto destination = index(action, "destinationNet", static_cast<unsigned>(beneficiaries.size()));
                        const auto from = number(action, "fromDay", day, horizon);
                        const auto boat = beneficiaries[net];
                        if (net == destination || beneficiaries[destination] != boat ||
                            std::ranges::is_permutation(net_cells[destination], net_cells[net]) ||
                            !edited_boats.insert(boat).second)
                            throw std::invalid_argument("Choisir un autre secteur déjà desservi par la même pirogue.");
                        std::optional<unsigned> source;
                        std::optional<cycle> template_cycle;
                        for (unsigned i = 0; i < next_cycles.size(); ++i) {
                            if (next_disabled[i]) continue;
                            const auto& item = next_cycles[i];
                            if (item.net == net && item.start == from && from > day)
                                source = i;
                            if (item.net == destination && item.finish <= day &&
                                (!template_cycle || item.finish > template_cycle->finish))
                                template_cycle = item;
                        }
                        if (!source || !template_cycle)
                            throw std::invalid_argument("La redistribution exige un cycle futur et un trajet de destination terminé.");
                        const auto shift = from - template_cycle->start;
                        template_cycle->start = from;
                        template_cycle->pose += shift;
                        template_cycle->remove += shift;
                        template_cycle->finish += shift;
                        template_cycle->offset += shift;
                        template_cycle->added = true;
                        if (template_cycle->finish > horizon)
                            throw std::invalid_argument("Le cycle de destination dépasse l’horizon courant.");
                        next_disabled[*source] = true;
                        next_cycles.push_back(std::move(*template_cycle));
                        next_disabled.push_back(false);
                        continue;
                    }
                    if (kind == "moveCycle" || kind == "extendCycle") {
                        const bool moving = kind == "moveCycle";
                        if (moving) fields(action, {"kind", "net", "fromDay", "startDay"});
                        else fields(action, {"kind", "net", "fromDay", "extraDay"});
                        const auto net = index(action, "net", static_cast<unsigned>(beneficiaries.size()));
                        const auto from = number(action, "fromDay", day, horizon);
                        auto match = std::ranges::find_if(next_cycles, [&](const cycle& item) {
                            return item.net == net && item.start == from && item.start > day;
                        });
                        if (match == next_cycles.end() || !edited_boats.insert(beneficiaries[net]).second)
                            throw std::invalid_argument("Choisir un seul cycle entièrement futur par pirogue.");
                        if (moving) {
                            const auto start = number(action, "startDay", day, horizon);
                            if (start <= day) throw std::invalid_argument("Le départ doit être futur.");
                            const auto shift = start - match->start;
                            match->start = start;
                            match->pose += shift;
                            match->remove += shift;
                            match->finish += shift;
                            match->offset += shift;
                        } else {
                            const auto delay = number(action, "extraDay", 0., horizon);
                            if (delay == 0.) throw std::invalid_argument("La prolongation doit être positive.");
                            match->remove += delay;
                            match->removal_delay += delay;
                            const auto removal = std::ranges::find_if(match->trips, [&](unsigned id) {
                                return fleet[id].operation == 2;
                            });
                            const auto& trip = fleet[*removal];
                            auto finish = trip.start + match->offset + match->removal_delay;
                            for (const auto duration : trip.delays) finish += duration;
                            match->finish = std::max(match->finish, finish);
                        }
                        if (match->finish > horizon)
                            throw std::invalid_argument("Le cycle se termine au-delà de l’horizon courant.");
                        continue;
                    }
                    if (kind == "repeatCycle") {
                        fields(action, {"kind", "net", "startDay"});
                        const auto net = index(action, "net", static_cast<unsigned>(beneficiaries.size()));
                        const auto start_day = number(action, "startDay", day, horizon);
                        if (start_day <= day)
                            throw std::invalid_argument("La répétition exige un départ futur.");
                        const auto boat = beneficiaries[net];
                        if (!edited_boats.insert(boat).second)
                            throw std::invalid_argument("Une seule décision d’activité par pirogue est admise.");
                        std::optional<cycle> completed;
                        for (unsigned i = 0; i < next_cycles.size(); ++i) {
                            const auto& option = next_cycles[i];
                            if (beneficiaries[option.net] != boat) continue;
                            if (option.finish > day && (!next_disabled[i] || option.net == net))
                                throw std::invalid_argument("La pirogue doit avoir terminé ses trajets et ses cycles programmés.");
                            if (option.net == net && option.finish <= day && !next_disabled[i]) completed = option;
                        }
                        if (!completed) throw std::invalid_argument("Ce filet ne dispose pas d’un cycle terminé à reproduire.");
                        const auto shift = start_day - completed->start;
                        completed->start = start_day;
                        completed->pose += shift;
                        completed->remove += shift;
                        completed->finish += shift;
                        completed->offset += shift;
                        completed->added = true;
                        if (completed->finish > horizon)
                            throw std::invalid_argument("Le nouveau cycle se termine au-delà de l’horizon courant.");
                        next_cycles.push_back(std::move(*completed));
                        next_disabled.push_back(false);
                        continue;
                    }
                    if (kind == "suspendBoat" || kind == "resumeBoat") {
                        fields(action, {"kind", "boat"});
                        const auto boat = index(action, "boat", config.recovery->boat_count);
                        if (!edited_boats.insert(boat).second)
                            throw std::invalid_argument("Une seule décision d’activité par pirogue est admise.");
                        bool eligible = false;
                        for (unsigned i = 0; i < cycles.size(); ++i) {
                            const auto& cycle = cycles[i];
                            if (beneficiaries[cycle.net] != boat || cycle.start <= day) continue;
                            next_disabled[i] = kind == "suspendBoat";
                            eligible = true;
                        }
                        if (!eligible) throw std::invalid_argument("Aucun cycle futur disponible pour cette pirogue.");
                        continue;
                    }
                    if (kind == "pressure") fields(action, {"kind", "cells", "coefficient"});
                    else if (kind == "strict" || kind == "reopen") fields(action, {"kind", "cells"});
                    else throw std::invalid_argument("Type d’intervention inconnu.");
                    const auto coefficient = kind == "pressure" ? number(action, "coefficient", 0., 1.) :
                        kind == "strict" ? 0. : 1.;
                    const auto& cells = field(action, "cells");
                    if (!cells.IsArray() || cells.Empty()) throw std::invalid_argument("Sélectionner au moins une maille.");
                    for (const auto& cell : cells.GetArray()) {
                        if (!cell.IsUint() || cell.GetUint() >= pressure.size() || !edited_cells.insert(cell.GetUint()).second)
                            throw std::invalid_argument("Maille inconnue ou concernée par plusieurs règles de la même décision.");
                        next_pressure[cell.GetUint()] = coefficient;
                        next_strict[cell.GetUint()] = kind == "strict";
                    }
                }
                std::map<unsigned, std::vector<const cycle*>> revised;
                for (unsigned i = 0; i < next_cycles.size(); ++i) {
                    const auto& cycle = next_cycles[i];
                    if (next_disabled[i]) continue;
                    const auto boat = beneficiaries[cycle.net];
                    if (cycle.finish > day && edited_boats.contains(boat))
                        revised[boat].push_back(&cycle);
                    if (cycle.remove <= day) continue;
                    for (const auto cell : net_cells[cycle.net]) {
                        if (edited_boats.contains(boat) && !config.strict_intervals.empty() &&
                            std::ranges::any_of(config.strict_intervals[cell], [&](const auto& interval) {
                                return interval.first < cycle.remove && interval.second > cycle.pose;
                            }))
                            throw std::invalid_argument("Le calendrier place un filet dans une réserve stricte.");
                        if (!next_strict[cell]) continue;
                        throw std::invalid_argument("Pêche incompatible avec la fermeture stricte. Filet #" +
                            std::to_string(cycle.net + 1) + (cycle.start <= day ? " en cycle engagé." : " en cycle programmé."));
                    }
                }
                for (auto& [boat, programmes] : revised) {
                    std::ranges::sort(programmes, {}, [](const cycle* value) { return value->start; });
                    std::set<unsigned> active_trips;
                    for (const auto* programme : programmes)
                        for (const auto trip : programme->trips)
                            if (!active_trips.insert(trip).second)
                                throw std::invalid_argument("Un trajet ne peut être programmé deux fois simultanément.");
                    for (std::size_t i = 1; i < programmes.size(); ++i)
                        if (programmes[i - 1]->finish > programmes[i]->start)
                            throw std::invalid_argument("Les déplacements de cette pirogue se chevauchent.");
                }
                if (type == "applyIntervention") {
                    for (const auto cell : edited_cells)
                        if (pressure[cell] != next_pressure[cell]) ecology.set_pressure(cell, day, next_pressure[cell]);
                    for (const auto& key : edited_ecology) {
                        const auto [cell, changing_capacity] = key;
                        const auto before = ecological_changes.contains(key) ? ecological_changes.at(key) :
                            changing_capacity ? config.cells[cell].kappa : config.cells[cell].growth;
                        if (before != next_ecology.at(key)) ecology.set_reaction(cell, changing_capacity, day, next_ecology.at(key));
                    }
                    for (const auto& key : edited_rates) {
                        const auto [index, diffusion] = key;
                        if (diffusion) ecology.set_conductance(index, day, next_rates.at(key));
                        else ecology.set_catchability(index, day, next_rates.at(key));
                    }
                    for (unsigned i = 0; i < next_cycles.size(); ++i) {
                        if (i < disabled.size() && next_disabled[i] == disabled[i] &&
                            next_cycles[i].offset == cycles[i].offset &&
                            next_cycles[i].removal_delay == cycles[i].removal_delay) continue;
                        for (const auto trip : next_cycles[i].trips) {
                            auto& departure = sim.models.get(fleet[trip].departure);
                            if (next_disabled[i]) {
                                sim.sched.remove(departure);
                                departure.tn = std::numeric_limits<double>::infinity();
                            } else {
                                const auto removal = fleet[trip].operation == 2 ? next_cycles[i].removal_delay : 0.;
                                guiers_coupled::schedule_at(sim, departure, fleet[trip].start + next_cycles[i].offset + removal);
                            }
                        }
                    }
                    pressure = std::move(next_pressure);
                    strict = std::move(next_strict);
                    disabled = std::move(next_disabled);
                    cycles = std::move(next_cycles);
                    ecological_changes = std::move(next_ecology);
                    rate_changes = std::move(next_rates);
                    advance(day, std::numeric_limits<unsigned>::max());
                    changed = true;
                }
            } else {
                fields(parameters, {});
                if (type == "pause") state = "suspended";
                else if (type == "finish" || type == "cancel") {
                    if (std::ranges::all_of(sim.dated_messages, [](const auto& queue) { return queue.empty(); }))
                        sim.dated_messages.clear();
                    require_native(sim.finalize(), "EXECUTION_ERROR", "Finalize interactive Guiers instance");
                    state = type == "finish" ? "finished" : "cancelled";
                    terminal = true;
                } else if (type != "status" && type != "observe")
                    throw std::invalid_argument("Commande interactive inconnue.");
            }
        } catch (const std::invalid_argument& error) {
            diagnostic = error.what();
        }

        ecology.validate_until(day);
        if (changed || ecology.last_sample_day() != day) ecology.sample(day);
        active_ms += milliseconds(clock_type::now() - began);
        guiers_output_stream output;
        rapidjson::Writer<guiers_output_stream> writer(output);
        protocol.begin(writer, state, day, horizon, clock.last_native_day, sim.next_time(), active_ms);
        writer.Key("status"); writer.String(diagnostic.empty() ? "accepted" : "rejected");
        writer.Key("reachedTarget"); writer.Bool(reached);
        writer.Key("engineVersion"); writer.String(IRRITATOR_RUNNER_ENGINE_VERSION);
        writer.Key("coreSha256"); writer.String(IRRITATOR_RUNNER_QSS_CORE_SHA256);
        writer.Key("numericalProfile"); writer.String("guiers-qss3-11g-2");
        writer.Key("openHorizon"); writer.Bool(manual);
        if (!diagnostic.empty()) { writer.Key("diagnostic"); writer.String(diagnostic.c_str()); }
        writer.Key("frame"); ecology.write_frame(writer, nominal_effort(day));
        for (auto i = first_move; i < emissions.size(); ++i) {
            const auto& item = emissions[i];
            travelling[item.boat] = item.stage < fleet[item.boat].delays.size();
        }
        for (auto i = first_operation; i < net_emissions.size(); ++i) {
            const auto& item = net_emissions[i];
            immersed[item.boat] = item.stage != 2;
        }
        std::set<unsigned> active_boats;
        for (unsigned i = 0; i < travelling.size(); ++i)
            if (travelling[i]) active_boats.insert(beneficiaries[fleet[i].net]);
        for (unsigned i = 0; i < immersed.size(); ++i)
            if (immersed[i]) active_boats.insert(beneficiaries[i]);
        writer.Key("activeBoats"); writer.Uint(static_cast<unsigned>(active_boats.size()));
        writer.Key("policy");
        writer.StartArray();
        for (unsigned i = 0; i < pressure.size(); ++i) {
            if (pressure[i] == 1. && !strict[i]) continue;
            writer.StartArray(); writer.Uint(i); writer.Double(pressure[i]); writer.Bool(strict[i]); writer.EndArray();
        }
        writer.EndArray();
        writer.Key("ecologicalChanges");
        writer.StartArray();
        for (const auto& [key, value] : ecological_changes) {
            writer.StartArray();
            writer.Uint(key.first); writer.String(key.second ? "capacity" : "growth"); writer.Double(value);
            writer.EndArray();
        }
        writer.EndArray();
        writer.Key("suspendedCycles");
        writer.StartArray();
        for (unsigned i = 0; i < cycles.size(); ++i)
            if (disabled[i]) writer.Uint(i);
        writer.EndArray();
        if (!rate_changes.empty()) {
            writer.Key("rateChanges"); writer.StartArray();
            for (const auto& [key, value] : rate_changes) {
                writer.StartArray(); writer.Uint(key.first); writer.String(key.second ? "diffusionFactor" : "catchability");
                writer.Double(value); writer.EndArray();
            }
            writer.EndArray();
        }
        writer.Key("futureCycles"); writer.StartArray();
        for (std::size_t i = 0; i < cycles.size(); ++i) {
            const auto& item = cycles[i];
            if (item.start <= day) continue;
            writer.StartArray(); writer.Uint(item.net); writer.Double(item.start);
            writer.Double(item.remove); writer.Double(item.finish); writer.Bool(disabled[i]); writer.EndArray();
        }
        writer.EndArray();
        writer.Key("additionalCycles");
        writer.StartArray();
        for (const auto& cycle : cycles) {
            if (!cycle.added) continue;
            writer.StartArray(); writer.Uint(cycle.net); writer.Double(cycle.start); writer.Double(cycle.finish); writer.EndArray();
        }
        writer.EndArray();
        const auto write_events = [&](const char* key, const std::vector<emission>& rows, std::size_t& offset) {
            writer.Key(key); writer.StartArray();
            for (const auto& item : std::span(rows).subspan(offset)) {
                writer.StartArray(); writer.Double(item.day); writer.Uint(item.boat); writer.Uint(item.stage); writer.EndArray();
            }
            writer.EndArray();
            offset = rows.size();
        };
        write_events("mobility", emissions, first_move);
        write_events("operations", net_emissions, first_operation);
        writer.Key("transfers"); ecology.write_transfers(writer, first_transfer);
        writer.EndObject();
        output.Put('\n');
        output.Flush();
        std::cout.flush();
    } while (!terminal && protocol.receive());
    return 0;
}
}
