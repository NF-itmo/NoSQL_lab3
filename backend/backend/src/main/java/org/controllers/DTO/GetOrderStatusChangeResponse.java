package org.controllers.DTO;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Data;

import java.time.Instant;

@Data
@AllArgsConstructor
public class GetOrderStatusChangeResponse {
    private Integer bookId;
    private String bookTitle;
    private String status;

    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Instant timestamp;
}
