package com.example.helmetai.detection;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "helmet-ai")
public record HelmetAiProperties(
        String endpoint,
        String accessToken,
        Duration connectTimeout,
        Duration readTimeout
) {
}
