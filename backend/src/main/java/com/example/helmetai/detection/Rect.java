package com.example.helmetai.detection;

import java.math.BigDecimal;

public record Rect(
        BigDecimal x,
        BigDecimal y,
        BigDecimal width,
        BigDecimal height
) {
}
