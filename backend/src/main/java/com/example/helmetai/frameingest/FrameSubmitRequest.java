package com.example.helmetai.frameingest;

import java.time.OffsetDateTime;

import jakarta.validation.constraints.NotBlank;

public record FrameSubmitRequest(
        @NotBlank String cameraId,
        @NotBlank String imageBase64,
        OffsetDateTime capturedAt,
        String reason,
        String accessToken
) {
}
