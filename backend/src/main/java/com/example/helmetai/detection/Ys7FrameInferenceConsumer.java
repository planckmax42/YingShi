package com.example.helmetai.detection;

import java.util.Base64;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import com.example.helmetai.messaging.FrameDetectionTask;
import com.example.helmetai.storage.FrameObjectStorage;
import com.example.helmetai.storage.FrameStagingStorage;


@Service
@ConditionalOnProperty(prefix = "frame-pipeline.inference", name = "provider", havingValue = "ys7", matchIfMissing = true)
class Ys7FrameInferenceConsumer implements FrameInferenceConsumer {

    private static final Logger logger = LoggerFactory.getLogger(Ys7FrameInferenceConsumer.class);

    private final FrameStagingStorage stagingStorage;
    private final FrameObjectStorage objectStorage;
    private final HelmetDetectionService helmetDetectionService;

    Ys7FrameInferenceConsumer(
            FrameStagingStorage stagingStorage,
            FrameObjectStorage objectStorage,
            HelmetDetectionService helmetDetectionService
    ) {
        this.stagingStorage = stagingStorage;
        this.objectStorage = objectStorage;
        this.helmetDetectionService = helmetDetectionService;
    }

    @Override
    public void consume(FrameDetectionTask task) {
        byte[] imageBytes = stagingStorage.read(task.objectKey());
        String imageBase64 = Base64.getEncoder().encodeToString(imageBytes);
        HelmetDetectionResponse response = helmetDetectionService.detectBase64(imageBase64, task.accessToken());
        var storedFrame = objectStorage.save(task.frameId(), task.cameraId(), task.capturedAt(), imageBytes);
        stagingStorage.deleteQuietly(task.objectKey());
        logger.info(
                "frame detection finished frameId={} cameraId={} code={} targetCount={} violation={} storedUri={}",
                task.frameId(),
                task.cameraId(),
                response.code(),
                response.targetCount(),
                response.hasViolation(),
                storedFrame.objectUri()
        );
    }
}
