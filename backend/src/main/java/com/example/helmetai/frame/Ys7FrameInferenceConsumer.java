package com.example.helmetai.frame;

import java.util.Base64;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import com.example.helmetai.helmet.HelmetDetectionResponse;
import com.example.helmetai.helmet.HelmetDetectionService;

@Service
@ConditionalOnProperty(prefix = "frame-pipeline.inference", name = "provider", havingValue = "ys7", matchIfMissing = true)
class Ys7FrameInferenceConsumer implements FrameInferenceConsumer {

    private static final Logger logger = LoggerFactory.getLogger(Ys7FrameInferenceConsumer.class);

    private final FrameObjectStorage storage;
    private final HelmetDetectionService helmetDetectionService;

    Ys7FrameInferenceConsumer(FrameObjectStorage storage, HelmetDetectionService helmetDetectionService) {
        this.storage = storage;
        this.helmetDetectionService = helmetDetectionService;
    }

    @Override
    public void consume(FrameDetectionTask task) {
        byte[] imageBytes = storage.read(task.objectKey());
        String imageBase64 = Base64.getEncoder().encodeToString(imageBytes);
        HelmetDetectionResponse response = helmetDetectionService.detectBase64(imageBase64, task.accessToken());
        logger.info(
                "frame detection finished frameId={} cameraId={} code={} targetCount={} violation={}",
                task.frameId(),
                task.cameraId(),
                response.code(),
                response.targetCount(),
                response.hasViolation()
        );
    }
}
