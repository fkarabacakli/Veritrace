FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build
WORKDIR /src
COPY src/Veritrace.Api/Veritrace.Api.csproj src/Veritrace.Api/
RUN dotnet restore src/Veritrace.Api/Veritrace.Api.csproj
COPY src/Veritrace.Api/ src/Veritrace.Api/
RUN dotnet publish src/Veritrace.Api/Veritrace.Api.csproj -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine
WORKDIR /app
COPY --from=build /out .
ENV PORT=8080
EXPOSE 8080
USER 65532
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:${PORT}/healthz || exit 1
ENTRYPOINT ["dotnet", "Veritrace.Api.dll"]
