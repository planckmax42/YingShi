package com.example.helmetai.detection;

public record DetectionResult(
        int id,
        int helmetType,
        int colorType,
        boolean violation,
        Rect headRect
) {
}
