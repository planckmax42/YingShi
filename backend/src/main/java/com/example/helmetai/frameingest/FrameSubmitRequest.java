package com.example.helmetai.frameingest;

import java.time.OffsetDateTime;

import jakarta.validation.constraints.NotBlank;

public record FrameSubmitRequest(
        @NotBlank String cameraId,
        String frameId,
        String imageBase64,
        String objectKey,
        String objectUri,
        OffsetDateTime capturedAt,
        String reason,
        String accessToken
) {
}
