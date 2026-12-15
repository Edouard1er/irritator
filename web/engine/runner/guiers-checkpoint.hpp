#pragma once

#include <irritator/binary-simulation.hpp>
#include <filesystem>
#include <fstream>

namespace guiers_checkpoint {
inline constexpr auto magic = irt::binary_magic('I', 'R', 'T', 'G');
inline constexpr irt::u32 version = 1;
inline constexpr std::string_view core = IRRITATOR_RUNNER_QSS_CORE_SHA256;

// The collectors use the same scalar encoding as IRTD. Containers are
// bounded by their remaining bytes before resizing. Model IDs are rebuilt
// from the immutable native request and checked when the dump is loaded.
template<class Stream>
struct fields {
    Stream& stream;
    static constexpr bool reading = Stream::is_reader;

    template<class... T>
    void operator()(T&... value)
    {
        (field(value), ...);
    }

    template<class T>
    void field(T& value)
    {
        if constexpr (requires { value.checkpoint(*this); })
            value.checkpoint(*this);
        else
            stream(value);
    }

    template<class T>
    void field(std::vector<T>& values)
    {
        if constexpr (std::is_same_v<T, double>) {
            if constexpr (reading) {
                const auto count = stream.template read_array_header<T>();
                if (!stream.can_allocate(count * sizeof(T))) return;
                values.resize(count);
                stream.read_span(std::span(values));
            } else {
                stream.write_array(std::span<const T>(values));
            }
        } else {
            irt::u64 size = values.size();
            stream(size);
            if constexpr (reading) {
                if (size > stream.remaining() || size > std::numeric_limits<std::size_t>::max() / sizeof(T) ||
                    !stream.can_allocate(static_cast<std::size_t>(size) * sizeof(T))) {
                    stream.fail();
                    return;
                }
                values.resize(static_cast<std::size_t>(size));
            }
            for (auto& value : values) field(value);
        }
    }

    void field(std::vector<bool>& values)
    {
        irt::u64 size = values.size();
        stream(size);
        if constexpr (reading) {
            if (size > stream.remaining() || !stream.can_allocate(static_cast<std::size_t>(size))) {
                stream.fail();
                return;
            }
            values.resize(static_cast<std::size_t>(size));
        }
        for (std::size_t i = 0; i < values.size(); ++i) {
            bool value = values[i];
            stream(value);
            if constexpr (reading) values[i] = value;
        }
    }
};

inline void save(const std::filesystem::path& file, const irt::simulation& sim,
                 const irt::binary_writer& collectors)
{
    irt::binary_writer engine;
    graph_native::require_native(irt::write_simulation(engine, sim),
                                 "SNAPSHOT_ERROR", "Write native IRTD checkpoint");
    irt::binary_writer header;
    header(magic, version, irt::binary_simulation_version, irt::u64(engine.size()),
           irt::u64(collectors.size()));
    header.write_bytes(core.data(), core.size());
    if (!header.ok() || !collectors.ok() || std::filesystem::exists(file))
        throw graph_native::run_error("SNAPSHOT_ERROR", "Invalid staging file or checkpoint state");
    const auto requested = header.size() + engine.size() + collectors.size();
    const auto available = std::filesystem::space(file.parent_path()).available;
    if (requested > available)
        throw graph_native::run_error("SNAPSHOT_ERROR", guiers_budget::exceeded(
          "checkpoint disk bytes", requested, static_cast<std::size_t>(available), "snapshot directory"));
    std::ofstream output(file, std::ios::binary);
    for (const auto part : {header.bytes(), engine.bytes(), collectors.bytes()})
        output.write(reinterpret_cast<const char*>(part.data()), static_cast<std::streamsize>(part.size()));
    output.close();
    if (!output)
        throw graph_native::run_error("SNAPSHOT_ERROR", "Could not write the staged checkpoint");
}

struct dump {
    std::vector<irt::u8> bytes;
    std::size_t engine_offset{}, engine_size{};
    std::size_t allocation_limit{};

    explicit dump(const std::filesystem::path& file)
    {
        allocation_limit = guiers_budget::read("GUIERS_PROCESS_MEMORY_BYTES", 805306368U,
                                                std::numeric_limits<unsigned>::max());
        const auto size = std::filesystem::file_size(file);
        if (size > allocation_limit)
            throw graph_native::run_error("SNAPSHOT_ERROR", guiers_budget::exceeded(
              "checkpoint bytes", static_cast<std::size_t>(size), allocation_limit, "GUIERS_PROCESS_MEMORY_BYTES"));
        std::ifstream input(file, std::ios::binary);
        bytes.resize(static_cast<std::size_t>(size));
        if (!input.read(reinterpret_cast<char*>(bytes.data()), static_cast<std::streamsize>(bytes.size())))
            throw graph_native::run_error("SNAPSHOT_ERROR", "Could not read native checkpoint");
        irt::binary_reader header(bytes);
        irt::u32 signature{}, format{}, engine_version{};
        irt::u64 engine{}, collectors{};
        header(signature, format, engine_version, engine, collectors);
        std::array<char, core.size()> fingerprint{};
        header.read_bytes(fingerprint.data(), fingerprint.size());
        if (!header.ok() || signature != magic || format != version ||
            engine_version != irt::binary_simulation_version ||
            std::string_view(fingerprint.data(), fingerprint.size()) != core ||
            engine > header.remaining() || collectors != header.remaining() - engine)
            throw graph_native::run_error("SNAPSHOT_ERROR", "Incompatible or incomplete Guiers checkpoint");
        engine_offset = header.position();
        engine_size = static_cast<std::size_t>(engine);
    }

    void restore(irt::simulation& sim) const
    {
        std::vector<std::pair<irt::model_id, irt::dynamics_type>> models;
        models.reserve(sim.models.size());
        for (const auto& model : sim.models)
            models.emplace_back(sim.models.get_id(model), model.type);
        irt::binary_reader reader{ std::span(bytes).subspan(engine_offset, engine_size) };
        reader.set_allocation_limit(allocation_limit);
        graph_native::require_native(irt::read_simulation(reader, sim, false),
                                     "SNAPSHOT_ERROR", "Read native IRTD checkpoint");
        if (reader.remaining() || sim.models.size() != models.size() ||
            !std::ranges::all_of(models, [&](const auto& expected) {
                const auto* model = sim.models.try_to_get(expected.first);
                return model && model->type == expected.second;
            }))
            throw graph_native::run_error("SNAPSHOT_ERROR", "Checkpoint models differ from the native programme");
    }

    irt::binary_reader collectors() const
    {
        irt::binary_reader reader{ std::span(bytes).subspan(engine_offset + engine_size) };
        reader.set_allocation_limit(allocation_limit);
        return reader;
    }

    void release() { std::vector<irt::u8>().swap(bytes); }
};

} // namespace guiers_checkpoint
