namespace Veritrace.Api.Common;

/// <summary>One vertical slice = one class implementing this. Discovered by reflection.</summary>
public interface IEndpoint
{
    void Map(IEndpointRouteBuilder app);
}

public static class EndpointExtensions
{
    public static IServiceCollection AddEndpoints(this IServiceCollection services)
    {
        var types = typeof(IEndpoint).Assembly.GetTypes()
            .Where(t => t is { IsAbstract: false, IsInterface: false } && t.IsAssignableTo(typeof(IEndpoint)));
        foreach (var t in types)
            services.AddTransient(typeof(IEndpoint), t);
        return services;
    }

    public static WebApplication MapEndpoints(this WebApplication app)
    {
        foreach (var e in app.Services.GetRequiredService<IEnumerable<IEndpoint>>())
            e.Map(app);
        return app;
    }
}
