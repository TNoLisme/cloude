FROM eclipse-temurin:21-jdk-alpine AS build

WORKDIR /app/digitalbanking-backend

COPY digitalbanking-backend/gradlew digitalbanking-backend/settings.gradle.kts digitalbanking-backend/build.gradle.kts ./
COPY digitalbanking-backend/gradle gradle
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew && ./gradlew dependencies --no-daemon

COPY digitalbanking-backend/src src
COPY digitalbanking-docs/openapi/digital-banking-v1.yaml ../digitalbanking-docs/openapi/digital-banking-v1.yaml
RUN ./gradlew bootJar --no-daemon -x test

FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app
RUN apk add --no-cache wget \
    && addgroup -S banking \
    && adduser -S banking -G banking

COPY --from=build /app/digitalbanking-backend/build/libs/*.jar app.jar

USER banking
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
