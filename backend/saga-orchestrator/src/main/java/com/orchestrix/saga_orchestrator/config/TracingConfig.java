package com.orchestrix.saga_orchestrator.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.zipkin.autoconfigure.ZipkinConnectionDetails;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class TracingConfig {

    @Value("${management.zipkin.tracing.endpoint:http://zipkin:9411/api/v2/spans}")
    private String zipkinEndpoint;

    @Bean
    public ZipkinConnectionDetails zipkinConnectionDetails() {
        return () -> zipkinEndpoint;
    }
}