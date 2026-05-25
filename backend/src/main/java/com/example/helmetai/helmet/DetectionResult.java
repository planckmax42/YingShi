package com.example.helmetai.helmet;

public record DetectionResult(
        int id,
        int helmetType,
        int colorType,
        boolean violation,
        Rect headRect
) {
}
