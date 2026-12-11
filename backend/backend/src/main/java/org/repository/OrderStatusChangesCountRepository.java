package org.repository;

import com.datastax.oss.driver.api.core.CqlSession;
import com.datastax.oss.driver.api.core.DefaultConsistencyLevel;
import com.datastax.oss.driver.api.core.cql.PreparedStatement;
import com.datastax.oss.driver.api.core.cql.Row;
import org.models.OrderState;
import org.models.OrderStatusChangesCount;
import org.repository.DTO.BookStatusAnalytics;
import org.repository.DTO.OrderStatusAnalytics;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Repository
public class OrderStatusChangesCountRepository {
    private static final ZoneOffset BUCKET_TIME_ZONE = ZoneOffset.UTC;
    private static final int FETCH_LIMIT = 100;

    private final CqlSession scyllaSession;
    private final DefaultConsistencyLevel writeConsistency;
    private final DefaultConsistencyLevel readConsistency;
    private final PreparedStatement createChange;
    private final PreparedStatement getChangesCount;
    private final PreparedStatement getChanges;
    private final PreparedStatement deleteChange;

    public OrderStatusChangesCountRepository(
            CqlSession scyllaSession,
            @Value("${scylla.write_consistency}") String writeConsistency,
            @Value("${scylla.read_consistency}") String readConsistency
    ) {
        this.scyllaSession = scyllaSession;
        this.writeConsistency = writeConsistency.isBlank() ? null : DefaultConsistencyLevel.valueOf(writeConsistency);
        this.readConsistency = readConsistency.isBlank() ? null : DefaultConsistencyLevel.valueOf(readConsistency);
        this.createChange = scyllaSession.prepare("""
                INSERT INTO order_status_changes_count (status, bucket, timestamp, id, book_id, book_title)
                VALUES (?, ?, ?, ?, ?, ?)
                """);
        this.getChangesCount = scyllaSession.prepare("""
                SELECT COUNT(*) AS changes_count
                FROM order_status_changes_count
                WHERE status = ? AND bucket = ? AND timestamp >= ? AND timestamp <= ?
                """);
        this.getChanges = scyllaSession.prepare("""
                SELECT book_id, status, book_title, timestamp
                FROM order_status_changes_count
                WHERE status = ? AND bucket = ? AND timestamp >= ? AND timestamp <= ?
                ORDER BY timestamp DESC
                """);
        this.deleteChange = scyllaSession.prepare("""
                DELETE FROM order_status_changes_count
                WHERE status = ? AND bucket = ?
                """);
    }

    public void create(
            Integer bookId,
            String bookTitle,
            OrderState status,
            Instant timestamp
    ) {
        scyllaSession.execute(createChange.bind(
                status.name(),
                timestamp.atZone(BUCKET_TIME_ZONE).toLocalDate(),
                timestamp,
                UUID.randomUUID().toString(),
                bookId,
                bookTitle
        ).setConsistencyLevel(writeConsistency));
    }

    public void deleteByPeriod(LocalDate from, LocalDate to) {
        for (LocalDate bucket = from; !bucket.isAfter(to); bucket = bucket.plusDays(1)) {
            for (OrderState status : OrderState.values()) {
                scyllaSession.execute(deleteChange.bind(
                        status.name(),
                        bucket
                ).setConsistencyLevel(writeConsistency));
            }
        }
    }

    public long getStatusCount(
            OrderState status,
            Instant from,
            Instant to
    ) {
        if (from.isAfter(to)) {
            return 0L;
        }

        long changes = 0L;
        final LocalDate fromBucket = from.atZone(BUCKET_TIME_ZONE).toLocalDate();
        final LocalDate toBucket = to.atZone(BUCKET_TIME_ZONE).toLocalDate();

        for (LocalDate bucket = toBucket; !bucket.isBefore(fromBucket); bucket = bucket.minusDays(1)) {
            for (Row row : scyllaSession.execute(getChangesCount.bind(status.name(), bucket, from, to)
                    .setConsistencyLevel(readConsistency))) {
                changes += row.getLong("changes_count");
            }
        }
        return changes;
    }

    public List<OrderStatusChangesCount> getChangesWithStatus(
            OrderState status,
            Instant from,
            Instant to,
            int start,
            int limit
    ) {
        if (from.isAfter(to)) {
            return List.of();
        }

        final List<OrderStatusChangesCount> changesLog = new ArrayList<>();
        final LocalDate fromBucket = from.atZone(BUCKET_TIME_ZONE).toLocalDate();
        final LocalDate toBucket = to.atZone(BUCKET_TIME_ZONE).toLocalDate();

        for (LocalDate bucket = toBucket; !bucket.isBefore(fromBucket); bucket = bucket.minusDays(1)) {
            for (Row row : scyllaSession.execute(
                    getChanges.bind(status.name(), bucket, from, to)
                            .setConsistencyLevel(readConsistency)
                            .setPageSize(FETCH_LIMIT)
            )) {
                changesLog.add(OrderStatusChangesCount.builder()
                        .status(OrderState.valueOf(row.getString("status")))
                        .bookTitle(row.getString("book_title"))
                        .bookId(row.getInt("book_id"))
                        .timestamp(row.getInstant("timestamp"))
                        .build()
                );
            }
        }

        final int fromIndex = Math.min(start, changesLog.size());
        final int toIndex = Math.min(fromIndex + limit, changesLog.size());

        return changesLog.subList(fromIndex, toIndex);
    }
}
