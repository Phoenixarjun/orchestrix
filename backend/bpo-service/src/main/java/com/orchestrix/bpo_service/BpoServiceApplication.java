package com.orchestrix.bpo_service;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling // Activates the SlaWatchdogService's @Scheduled(fixedRate = 60_000) task
public class BpoServiceApplication {

	public static void main(String[] args) {
		SpringApplication.run(BpoServiceApplication.class, args);
	}
}

