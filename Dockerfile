# One image per module. Build from the repository root:
#   docker build --build-arg SERVICE=discovery-service --build-arg PORT=8761 -t nextminds-discovery .
#   docker build --build-arg SERVICE=gateway-service --build-arg PORT=8080 -t nextminds-gateway .
#   docker build --build-arg SERVICE=auth-service --build-arg PORT=8081 -t nextminds-auth .
#   docker build --build-arg SERVICE=user-service --build-arg PORT=8082 -t nextminds-user .
#   docker build --build-arg SERVICE=admin-service --build-arg PORT=8083 -t nextminds-admin .
#   docker build --build-arg SERVICE=consulting-service --build-arg PORT=8084 -t nextminds-consulting .

ARG SERVICE=gateway-service
ARG PORT=8080

FROM eclipse-temurin:24-jdk AS build
ARG SERVICE
WORKDIR /src

COPY mvnw ./
COPY .mvn .mvn
COPY pom.xml ./
COPY discovery-service/pom.xml discovery-service/pom.xml
COPY gateway-service/pom.xml gateway-service/pom.xml
COPY auth-service/pom.xml auth-service/pom.xml
COPY admin-service/pom.xml admin-service/pom.xml
COPY consulting-service/pom.xml consulting-service/pom.xml
COPY user-service/pom.xml user-service/pom.xml

RUN chmod +x mvnw \
    && ./mvnw -B -ntp -pl "${SERVICE}" -am -DskipTests dependency:go-offline

COPY ${SERVICE}/src ${SERVICE}/src

RUN set -eu \
    && ./mvnw -B -ntp -pl "${SERVICE}" -am -DskipTests package \
    && jar="$(find "${SERVICE}/target" -maxdepth 1 -type f -name "${SERVICE}-*.jar" ! -name '*.original' | head -n 1)" \
    && test -n "${jar}" \
    && cp "${jar}" /src/app.jar

FROM eclipse-temurin:24-jre AS runtime
ARG PORT=8080

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 atlasminds \
    && useradd --system --uid 10001 --gid atlasminds --home-dir /app --shell /usr/sbin/nologin atlasminds \
    && mkdir -p /app \
    && chown atlasminds:atlasminds /app

WORKDIR /app
COPY --from=build --chown=atlasminds:atlasminds /src/app.jar /app/app.jar

USER atlasminds
EXPOSE ${PORT}
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75.0"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
