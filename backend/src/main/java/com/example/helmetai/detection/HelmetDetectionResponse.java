package com.example.helmetai.detection;

import java.util.List;

import com.fasterxml.jackson.databind.JsonNode;

public record HelmetDetectionResponse(
        String code,
        String msg,
        String requestId,
        boolean success,
        boolean hasViolation,
        int targetCount,
        List<DetectionResult> detections,
        JsonNode raw
) {
}
