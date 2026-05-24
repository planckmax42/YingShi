package com.example.helmetai.helmet;

import java.math.BigDecimal;

public record Rect(
        BigDecimal x,
        BigDecimal y,
        BigDecimal width,
        BigDecimal height
) {
}
