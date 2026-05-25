package com.example.helmetai.frame;

import java.time.OffsetDateTime;

public record FrameDetectionTask(
        String frameId,
        String cameraId,
        OffsetDateTime capturedAt,
        String objectKey,
        String objectUri,
        String reason,
        String accessToken
) {
}
