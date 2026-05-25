package com.example.helmetai.frame;

import java.time.OffsetDateTime;

public interface FrameObjectStorage {

    StoredFrame save(String frameId, String cameraId, OffsetDateTime capturedAt, byte[] imageBytes);

    byte[] read(String objectKey);
}
