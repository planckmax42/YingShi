package com.example.helmetai.storage;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.example.helmetai.config.FramePipelineProperties;
import com.example.helmetai.detection.HelmetDetectionException;

@Service
@ConditionalOnProperty(prefix = "frame-pipeline.storage", name = "provider", havingValue = "local", matchIfMissing = true)
class LocalFrameObjectStorage implements FrameObjectStorage {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final Path rootDir;

    LocalFrameObjectStorage(FramePipelineProperties properties) {
        this.rootDir = Path.of(properties.getStorage().getLocalDir()).toAbsolutePath().normalize();
    }

    @Override
    public StoredFrame save(String frameId, String cameraId, OffsetDateTime capturedAt, byte[] imageBytes) {
        String objectKey = objectKey(frameId, cameraId, capturedAt);
        Path target = rootDir.resolve(objectKey).normalize();
        if (!target.startsWith(rootDir)) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "非法对象存储路径");
        }

        try {
            Files.createDirectories(target.getParent());
            Files.write(target, imageBytes);
            return new StoredFrame(objectKey, target.toUri().toString());
        } catch (IOException ex) {
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "保存抽帧图片失败");
        }
    }

    @Override
    public byte[] read(String objectKey) {
        Path target = rootDir.resolve(objectKey).normalize();
        if (!target.startsWith(rootDir)) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "非法对象存储路径");
        }

        try {
            return Files.readAllBytes(target);
        } catch (IOException ex) {
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "读取抽帧图片失败");
        }
    }

    private String objectKey(String frameId, String cameraId, OffsetDateTime capturedAt) {
        String safeCameraId = cameraId.replaceAll("[^a-zA-Z0-9_-]", "_");
        return "frames/%s/%s/%s.jpg".formatted(
                safeCameraId,
                DATE_FORMAT.format(capturedAt),
                frameId
        );
    }
}
