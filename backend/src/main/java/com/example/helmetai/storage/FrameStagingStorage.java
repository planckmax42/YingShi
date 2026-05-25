package com.example.helmetai.storage;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Objects;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.example.helmetai.config.FramePipelineProperties;
import com.example.helmetai.detection.HelmetDetectionException;

@Service
public class FrameStagingStorage {

    private static final Logger logger = LoggerFactory.getLogger(FrameStagingStorage.class);
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final Path rootDir;

    FrameStagingStorage(FramePipelineProperties properties) {
        this.rootDir = resolveRootDir(properties.getStorage().getStagingDir());
    }

    public StoredFrame save(String frameId, String cameraId, OffsetDateTime capturedAt, byte[] imageBytes) {
        String objectKey = objectKey(frameId, cameraId, capturedAt);
        Path target = resolve(objectKey);

        try {
            Files.createDirectories(target.getParent());
            Files.write(target, imageBytes);
            return new StoredFrame(objectKey, target.toUri().toString());
        } catch (IOException ex) {
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "保存抽帧图片到本地暂存目录失败");
        }
    }

    public byte[] read(String objectKey) {
        Path target = resolve(objectKey);

        try {
            return Files.readAllBytes(target);
        } catch (IOException ex) {
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "读取本地暂存抽帧图片失败");
        }
    }

    public void deleteQuietly(String objectKey) {
        Path target = resolve(objectKey);

        try {
            Files.deleteIfExists(target);
        } catch (IOException ex) {
            logger.warn("failed to delete staged frame objectKey={} path={}", objectKey, target, ex);
        }
    }

    private Path resolve(String objectKey) {
        Path target = rootDir.resolve(objectKey).normalize();
        if (!target.startsWith(rootDir)) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "非法本地暂存路径");
        }
        return target;
    }

    private Path resolveRootDir(String stagingDir) {
        Path configuredDir = Path.of(stagingDir);
        if (configuredDir.isAbsolute()) {
            return configuredDir.normalize();
        }

        Path workingDir = Path.of("").toAbsolutePath().normalize();
        Path projectRoot = Objects.equals(workingDir.getFileName(), Path.of("backend"))
                ? workingDir.getParent()
                : workingDir;
        return projectRoot.resolve(configuredDir).normalize();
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
