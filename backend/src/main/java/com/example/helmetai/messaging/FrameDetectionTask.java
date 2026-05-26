package com.example.helmetai.messaging;

import java.time.OffsetDateTime;

public record FrameDetectionTask(
        String frameId,
        String cameraId,
        OffsetDateTime capturedAt,
        String objectKey,
        String objectUri,
        String storage,
        String reason,
        String accessToken
) {
}
