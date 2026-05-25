package com.example.helmetai.storage;

import java.io.ByteArrayInputStream;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import com.aliyun.oss.ClientException;
import com.aliyun.oss.OSS;
import com.aliyun.oss.OSSClientBuilder;
import com.aliyun.oss.OSSException;
import com.aliyun.oss.model.ObjectMetadata;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.example.helmetai.config.FramePipelineProperties;
import com.example.helmetai.detection.HelmetDetectionException;

@Service
@ConditionalOnProperty(prefix = "frame-pipeline.storage", name = "provider", havingValue = "aliyun-oss", matchIfMissing = true)
class AliyunOssFrameObjectStorage implements FrameObjectStorage {

    private static final Logger logger = LoggerFactory.getLogger(AliyunOssFrameObjectStorage.class);
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final OSS ossClient;
    private final String bucket;
    private final String keyPrefix;

    AliyunOssFrameObjectStorage(FramePipelineProperties properties) {
        var oss = properties.getStorage().getAliyunOss();
        this.bucket = required(oss.getBucket(), "缺少 ALIYUN_OSS_BUCKET");
        this.keyPrefix = normalizePrefix(oss.getKeyPrefix());
        this.ossClient = new OSSClientBuilder().build(
                required(oss.getEndpoint(), "缺少 ALIYUN_OSS_ENDPOINT"),
                required(oss.getAccessKeyId(), "缺少 ALIYUN_OSS_ACCESS_KEY_ID"),
                required(oss.getAccessKeySecret(), "缺少 ALIYUN_OSS_ACCESS_KEY_SECRET")
        );
    }

    @Override
    public StoredFrame save(String frameId, String cameraId, OffsetDateTime capturedAt, byte[] imageBytes) {
        String objectKey = objectKey(frameId, cameraId, capturedAt);
        try {
            ObjectMetadata metadata = new ObjectMetadata();
            metadata.setContentType("image/jpeg");
            metadata.setContentLength(imageBytes.length);
            ossClient.putObject(bucket, objectKey, new ByteArrayInputStream(imageBytes), metadata);
            return new StoredFrame(objectKey, "oss://%s/%s".formatted(bucket, objectKey));
        } catch (OSSException | ClientException ex) {
            logger.warn("failed to save frame to aliyun oss bucket={} key={}", bucket, objectKey, ex);
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "保存抽帧图片到阿里云 OSS 失败");
        }
    }

    @Override
    public byte[] read(String objectKey) {
        try (var object = ossClient.getObject(bucket, objectKey);
             var stream = object.getObjectContent()) {
            return stream.readAllBytes();
        } catch (Exception ex) {
            logger.warn("failed to read frame from aliyun oss bucket={} key={}", bucket, objectKey, ex);
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, "读取阿里云 OSS 抽帧图片失败");
        }
    }

    private String objectKey(String frameId, String cameraId, OffsetDateTime capturedAt) {
        String safeCameraId = cameraId.replaceAll("[^a-zA-Z0-9_-]", "_");
        String key = "frames/%s/%s/%s.jpg".formatted(
                safeCameraId,
                DATE_FORMAT.format(capturedAt),
                frameId
        );
        if (!StringUtils.hasText(keyPrefix)) {
            return key;
        }
        return keyPrefix + "/" + key;
    }

    private String normalizePrefix(String prefix) {
        if (!StringUtils.hasText(prefix)) {
            return "";
        }
        return prefix.trim().replaceAll("^/+", "").replaceAll("/+$", "");
    }

    private String required(String value, String message) {
        if (!StringUtils.hasText(value)) {
            throw new HelmetDetectionException(HttpStatus.INTERNAL_SERVER_ERROR, message);
        }
        return value.trim();
    }
}
