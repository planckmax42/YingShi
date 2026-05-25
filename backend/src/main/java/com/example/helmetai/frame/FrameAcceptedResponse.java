package com.example.helmetai.frame;

public record FrameAcceptedResponse(
        String frameId,
        String cameraId,
        String objectKey,
        String objectUri,
        String queue,
        boolean queued
) {
}
