package com.example.helmetai.helmet;

import jakarta.validation.constraints.NotBlank;

public record Base64DetectionRequest(
        @NotBlank String imageBase64,
        String accessToken
) {
}
