package com.apta.directmanager;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.strategy.workspace.core.error.WorkspaceException;

import java.util.Map;

/** The modules throw WorkspaceException (also WorkspaceReferenceException); this is the app's error format. */
@RestControllerAdvice
class WorkspaceErrors {

    @ExceptionHandler(WorkspaceException.class)
    ResponseEntity<Map<String, Object>> handle(WorkspaceException e) {
        return ResponseEntity.status(e.getStatus()).body(Map.of("error", String.valueOf(e.getMessage())));
    }
}
