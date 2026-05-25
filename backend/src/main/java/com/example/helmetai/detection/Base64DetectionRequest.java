package com.example.helmetai.detection;

import jakarta.validation.constraints.NotBlank;

public record Base64DetectionRequest(
        @NotBlank String imageBase64,
        String accessToken
) {
}
