package com.example.helmetai.storage;

import java.io.ByteArrayInputStream;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.example.helmetai.config.FramePipelineProperties;
import com.example.helmetai.detection.HelmetDetectionException;

import io.minio.BucketExistsArgs;
import io.minio.GetObjectArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;

@Service
@ConditionalOnProperty(prefix = "frame-pipeline.storage", name = "provider", havingValue = "minio")
class MinioFrameObjectStorage implements FrameObjectStorage {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final MinioClient minioClient;
    private final String bucket;

    MinioFrameObjectStorage(FramePipelineProperties properties) {
        var minio = properties.getStorage().getMinio();
        this.bucket = minio.getBucket();
        this.minioClient = MinioClient.builder()
                .endpoint(minio.getEndpoint())
                .credentials(minio.getAccessKey(), minio.getSecretKey())
                .build();
    }

    @Override
    public StoredFrame save(String frameId, String cameraId, OffsetDateTime capturedAt, byte[] imageBytes) {
        String objectKey = objectKey(frameId, cameraId, capturedAt);
        try {
            ensureBucket();
            minioClient.putObject(PutObjectArgs.builder()
                    .bucket(bucket)
                    .object(objectKey)
                    .contentType("image/jpeg")
                    .stream(new ByteArrayInputStream(imageBytes), imageBytes.length, -1)
                    .build());
            return new StoredFrame(objectKey, "s3://%s/%s".formatted(bucket, objectKey));
        } catch (Exception ex) {
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "保存抽帧图片到对象存储失败");
        }
    }

    @Override
    public byte[] read(String objectKey) {
        try (var object = minioClient.getObject(GetObjectArgs.builder()
                .bucket(bucket)
                .object(objectKey)
                .build())) {
            return object.readAllBytes();
        } catch (Exception ex) {
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "读取对象存储抽帧图片失败");
        }
    }

    private void ensureBucket() throws Exception {
        boolean exists = minioClient.bucketExists(BucketExistsArgs.builder().bucket(bucket).build());
        if (!exists) {
            minioClient.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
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
