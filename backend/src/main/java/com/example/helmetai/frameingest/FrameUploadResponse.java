package com.example.helmetai.frameingest;

public record FrameUploadResponse(
        String frameId,
        String cameraId,
        String objectKey,
        String objectUri
) {
}
