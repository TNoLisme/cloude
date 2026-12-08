package com.simulatedbank.banking.fraud.domain;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Objects;
import java.util.OptionalDouble;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/** Sends fixed synthetic scenarios; it is not connected to the transfer runtime. */
public final class SystemOneSyntheticClient {
    private static final int MAX_RESPONSE_BYTES = 8192;
    private final ObjectMapper mapper;
    private final URI endpoint;
    private final String apiKey;
    private final String model;
    private final Duration timeout;
    private final HttpClient client;

    public SystemOneSyntheticClient(ObjectMapper mapper, URI endpoint, String apiKey, String model, Duration timeout) {
        this.mapper = Objects.requireNonNull(mapper);
        this.endpoint = Objects.requireNonNull(endpoint);
        this.apiKey = Objects.requireNonNull(apiKey);
        this.model = Objects.requireNonNull(model);
        this.timeout = Objects.requireNonNull(timeout);
        if (endpoint.getHost() == null || endpoint.getUserInfo() != null
                || !("https".equalsIgnoreCase(endpoint.getScheme())
                || ("http".equalsIgnoreCase(endpoint.getScheme())
                && ("127.0.0.1".equals(endpoint.getHost()) || "localhost".equals(endpoint.getHost()))))
                || apiKey.isBlank() || timeout.isZero() || timeout.isNegative()
                || timeout.compareTo(Duration.ofSeconds(10)) > 0) {
            throw new IllegalArgumentException("Invalid synthetic client configuration");
        }
        this.client = HttpClient.newBuilder().connectTimeout(timeout).followRedirects(HttpClient.Redirect.NEVER).build();
    }

    public OptionalDouble score(SystemOneSyntheticContract.Scenario scenario) {
        try {
            return send(SystemOneSyntheticContract.request(mapper, model, scenario));
        } catch (IOException | IllegalArgumentException failure) {
            return OptionalDouble.empty();
        }
    }

    private OptionalDouble send(String body) {
        try {
            HttpRequest request = HttpRequest.newBuilder(endpoint).timeout(timeout)
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build();
            var future = client.sendAsync(request, responseInfo -> {
                var subscriber = HttpResponse.BodySubscribers.ofByteArray();
                return new HttpResponse.BodySubscriber<byte[]>() {
                    private Flow.Subscription subscription;
                    private int received;
                    public java.util.concurrent.CompletionStage<byte[]> getBody() { return subscriber.getBody(); }
                    public void onSubscribe(Flow.Subscription value) {
                        subscription = value;
                        subscriber.onSubscribe(value);
                    }
                    public void onNext(java.util.List<java.nio.ByteBuffer> chunks) {
                        for (var chunk : chunks) {
                            if (chunk.remaining() > MAX_RESPONSE_BYTES - received) {
                                subscription.cancel();
                                subscriber.onError(new IOException("Response too large"));
                                return;
                            }
                            received += chunk.remaining();
                        }
                        subscriber.onNext(chunks);
                    }
                    public void onError(Throwable error) { subscriber.onError(error); }
                    public void onComplete() { subscriber.onComplete(); }
                };
            });
            HttpResponse<byte[]> response;
            try {
                response = future.get(timeout.toNanos(), TimeUnit.NANOSECONDS);
            } catch (TimeoutException | InterruptedException failure) {
                future.cancel(true);
                throw failure;
            }
            if (response.statusCode() != 200) return OptionalDouble.empty();
            return OptionalDouble.of(SystemOneSyntheticContract.parse(mapper,
                    new String(response.body(), StandardCharsets.UTF_8)));
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return OptionalDouble.empty();
        } catch (ExecutionException | TimeoutException | IllegalArgumentException failure) {
            return OptionalDouble.empty();
        }
    }
}
