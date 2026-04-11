package tracing

import (
	"log"
	"os"

	"go.opentelemetry.io/contrib/propagators/b3"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/exporters/zipkin"
	"go.opentelemetry.io/otel/propagation"
	"go.opentelemetry.io/otel/sdk/resource"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"
	semconv "go.opentelemetry.io/otel/semconv/v1.17.0"
)

func InitTracing(serviceName string) *sdktrace.TracerProvider {
	zipkinEndpoint := os.Getenv("ZIPKIN_ENDPOINT")
	if zipkinEndpoint == "" {
		log.Printf("[Zipkin] ZIPKIN_ENDPOINT not set, skipping tracing init for %s", serviceName)
		return nil
	}

	exporter, err := zipkin.New(zipkinEndpoint)
	if err != nil {
		log.Printf("[Zipkin] Failed to create exporter: %v", err)
		return nil
	}

	tp := sdktrace.NewTracerProvider(
		sdktrace.WithBatcher(exporter),
		sdktrace.WithResource(resource.NewWithAttributes(
			semconv.SchemaURL,
			semconv.ServiceNameKey.String(serviceName),
		)),
	)

	otel.SetTracerProvider(tp)
	otel.SetTextMapPropagator(propagation.NewCompositeTextMapPropagator(
		b3.New(),
	))

	log.Printf("[Zipkin] Tracing initialized for %s - exporting to %s", serviceName, zipkinEndpoint)
	return tp
}
