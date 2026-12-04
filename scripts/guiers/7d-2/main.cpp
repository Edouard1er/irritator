#include "graph-observations.hpp"

#include <rapidjson/document.h>
#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>

#include <iostream>

int run_guiers_mobility(const rapidjson::Value& request, bool fishing, bool coupled);

int main()
{
    try {
        std::string input;
        char bytes[4096];
        while (std::cin.read(bytes, sizeof(bytes)) || std::cin.gcount()) {
            input.append(bytes, static_cast<std::size_t>(std::cin.gcount()));
            if (input.size() > 512 * 1024)
                throw graph_native::run_error("INPUT_LIMIT", "Coupled request exceeds 512 KiB");
        }
        rapidjson::Document request;
        request.Parse<rapidjson::kParseFullPrecisionFlag>(input.data(), input.size());
        if (request.HasParseError() || !request.IsObject() || !request.HasMember("profile") ||
            !request["profile"].IsString() || std::string_view(request["profile"].GetString(),
            request["profile"].GetStringLength()) != "P1-7D.2")
            throw std::invalid_argument("Expected an explicit P1-7D.2 request");
        return run_guiers_mobility(request, true, true);
    } catch (const std::exception& ex) {
        const auto* native = dynamic_cast<const graph_native::run_error*>(&ex);
        const auto* code = native ? native->code : "INVALID_MODEL";
        rapidjson::StringBuffer output;
        rapidjson::Writer<rapidjson::StringBuffer> writer(output);
        writer.StartObject();
        writer.Key("schemaVersion"); writer.Uint(1);
        writer.Key("profile"); writer.String("P1-7D.2");
        writer.Key("coreSha256"); writer.String(IRRITATOR_RUNNER_QSS_CORE_SHA256);
        writer.Key("engineArchiveSha256"); writer.String(QUALIFICATION_ENGINE_SHA256);
        writer.Key("status"); writer.String("failed");
        writer.Key("error"); writer.StartObject();
        writer.Key("code"); writer.String(code);
        writer.Key("message"); writer.String(ex.what());
        writer.EndObject(); writer.EndObject();
        std::cout << output.GetString() << '\n';
        std::cerr << "P1-7D.2 " << code << " · " << ex.what() << '\n';
        return 2;
    }
}
