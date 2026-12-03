// Included inside namespace irt in the isolated engine build.
struct n2_state;

struct n2_conservative_tag {
    static constexpr std::string_view y_names[] = { "commit", "capture", "diffusion" };
};

struct n2_conservative {
    std::vector<input_port> x;
    static constexpr port_type x_extra_type = port_type::scalar;
    output_port_id y[3] = {};
    static constexpr port_type y_types[] = { port_type::ping, port_type::ping, port_type::ping };

    // The harness owns the storage for the lifetime of this simulation. A
    // copied or deserialized model has no binding and fails initialization.
    n2_state* state = nullptr;
    time sigma = time_domain<time>::infinity;
    time deadline = time_domain<time>::infinity;
    bool publishing = false;

    n2_conservative() noexcept = default;
    n2_conservative(const n2_conservative&) noexcept {}
    status initialize(simulation&) noexcept;
    status transition(simulation&, time, time, time) noexcept;
    status lambda(simulation&) noexcept;
    time next_event_time(time) const noexcept { return deadline; }
};

template<typename Archive>
void binary_serialize(Archive& archive, n2_conservative&) noexcept
{
    archive.fail();
}
