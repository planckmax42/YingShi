package com.example.helmetai.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.rabbit.annotation.EnableRabbit;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.example.helmetai.config.FramePipelineProperties;

@Configuration
@EnableRabbit
class FrameQueueConfig {

    @Bean
    Jackson2JsonMessageConverter jackson2JsonMessageConverter(ObjectMapper objectMapper) {
        return new Jackson2JsonMessageConverter(objectMapper);
    }

    @Bean
    DirectExchange frameExchange(FramePipelineProperties properties) {
        return new DirectExchange(properties.getRabbit().getExchange(), true, false);
    }

    @Bean
    DirectExchange frameDeadLetterExchange(FramePipelineProperties properties) {
        return new DirectExchange(properties.getRabbit().getDeadLetterExchange(), true, false);
    }

    @Bean
    Queue frameDetectionQueue(FramePipelineProperties properties) {
        var rabbit = properties.getRabbit();
        return QueueBuilder.durable(rabbit.getQueue())
                .ttl((int) rabbit.getMessageTtl().toMillis())
                .deadLetterExchange(rabbit.getDeadLetterExchange())
                .deadLetterRoutingKey(rabbit.getDeadLetterRoutingKey())
                .build();
    }

    @Bean
    Queue frameDetectionDeadLetterQueue(FramePipelineProperties properties) {
        return QueueBuilder.durable(properties.getRabbit().getDeadLetterQueue()).build();
    }

    @Bean
    Binding frameDetectionBinding(
            Queue frameDetectionQueue,
            DirectExchange frameExchange,
            FramePipelineProperties properties
    ) {
        return BindingBuilder.bind(frameDetectionQueue)
                .to(frameExchange)
                .with(properties.getRabbit().getRoutingKey());
    }

    @Bean
    Binding frameDetectionDeadLetterBinding(
            Queue frameDetectionDeadLetterQueue,
            DirectExchange frameDeadLetterExchange,
            FramePipelineProperties properties
    ) {
        return BindingBuilder.bind(frameDetectionDeadLetterQueue)
                .to(frameDeadLetterExchange)
                .with(properties.getRabbit().getDeadLetterRoutingKey());
    }
}
