package com.orchestrix.inventory_service.infrastructure.idempotency;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a method as idempotent.
 * The aspect will inspect the payload to extract the commandId and commandType
 * to ensure that this method is only executed once per unique command.
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Idempotent {
    
    /**
     * The type of the command (e.g., "RESERVE_INVENTORY").
     */
    String commandType();
}
