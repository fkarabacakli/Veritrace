FROM node:22.24.0-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
# vite outDir is ../src/Veritrace.Api/wwwroot
RUN mkdir -p /src/Veritrace.Api && npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0.405-alpine3.24 AS build
WORKDIR /src
COPY src/Veritrace.Api/Veritrace.Api.csproj src/Veritrace.Api/
RUN dotnet restore src/Veritrace.Api/Veritrace.Api.csproj
COPY src/Veritrace.Api/ src/Veritrace.Api/
COPY --from=web /src/Veritrace.Api/wwwroot src/Veritrace.Api/wwwroot
RUN dotnet publish src/Veritrace.Api/Veritrace.Api.csproj -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16-alpine3.24
# Pull Alpine security fixes newer than the base image (image scan blocks on HIGH CVEs).
RUN apk upgrade --no-cache
WORKDIR /app
COPY --from=build /out .
ENV PORT=8080
EXPOSE 8080
USER 65532
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:${PORT}/healthz || exit 1
ENTRYPOINT ["dotnet", "Veritrace.Api.dll"]
