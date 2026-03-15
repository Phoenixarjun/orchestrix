package com.orchestrix.saga_orchestrator.infrastructure.logging;

import org.apache.kafka.clients.consumer.ConsumerInterceptor;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.clients.consumer.OffsetAndMetadata;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.header.Header;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Map;

@Component
public class TraceIdConsumerInterceptor implements ConsumerInterceptor<String, String> {

    public static final String TRACE_ID_HEADER = "X-B3-TraceId";
    public static final String TRACE_ID_MDC_KEY = "traceId";

    @Override
    public ConsumerRecords<String, String> onConsume(ConsumerRecords<String, String> records) {
        records.forEach(record -> {
            Header header = record.headers().lastHeader(TRACE_ID_HEADER);
            if (header != null) {
                String traceId = new String(header.value(), StandardCharsets.UTF_8);
                MDC.put(TRACE_ID_MDC_KEY, traceId);
            }
        });
        return records;
    }

    @Override
    public void onCommit(Map<TopicPartition, OffsetAndMetadata> offsets) {
        MDC.remove(TRACE_ID_MDC_KEY);
    }

    @Override
    public void close() {}

    @Override
    public void configure(Map<String, ?> configs) {}
}
