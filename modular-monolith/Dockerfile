FROM eclipse-temurin:24-jdk AS build
WORKDIR /src
COPY mvnw ./
COPY .mvn .mvn
COPY modular-monolith/pom.xml modular-monolith/pom.xml
RUN chmod +x mvnw && ./mvnw -B -ntp -f modular-monolith/pom.xml -DskipTests dependency:go-offline
COPY modular-monolith/src modular-monolith/src
RUN ./mvnw -B -ntp -f modular-monolith/pom.xml -DskipTests package

FROM eclipse-temurin:24-jre AS runtime
RUN groupadd --system --gid 10001 atlasminds \
    && useradd --system --uid 10001 --gid atlasminds --home-dir /app --shell /usr/sbin/nologin atlasminds
WORKDIR /app
COPY --from=build --chown=atlasminds:atlasminds /src/modular-monolith/target/modular-monolith-0.0.1-SNAPSHOT.jar /app/app.jar
USER atlasminds
EXPOSE 8090
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
