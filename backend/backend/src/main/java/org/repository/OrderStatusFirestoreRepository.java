package org.repository;

import com.datastax.oss.driver.api.core.CqlSession;
import com.datastax.oss.driver.api.core.DefaultConsistencyLevel;
import com.datastax.oss.driver.api.core.cql.PreparedStatement;
import com.datastax.oss.driver.api.core.cql.Row;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.Transaction;
import org.models.OrderState;
import org.repository.DTO.BookStatusAnalytics;
import org.repository.DTO.OrderStatusAnalytics;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Repository
public class OrderStatusFirestoreRepository {
    private static final ZoneOffset BUCKET_TIME_ZONE = ZoneOffset.UTC;
    private static final int FETCH_LIMIT = 100;

    private final CqlSession scyllaSession;
    private final DefaultConsistencyLevel writeConsistency;
    private final DefaultConsistencyLevel readConsistency;
    private final PreparedStatement createLog;
    private final PreparedStatement getLogs;
    private final PreparedStatement deleteLog;

    public OrderStatusFirestoreRepository(
            CqlSession scyllaSession,
            @Value("${scylla.write_consistency}") String writeConsistency,
            @Value("${scylla.read_consistency}") String readConsistency
    ) {
        this.scyllaSession = scyllaSession;
        this.writeConsistency = writeConsistency.isBlank() ? null : DefaultConsistencyLevel.valueOf(writeConsistency);
        this.readConsistency = readConsistency.isBlank() ? null : DefaultConsistencyLevel.valueOf(readConsistency);
        this.createLog = scyllaSession.prepare("""
                INSERT INTO order_status_log (bucket, status, book_id, book_title, timestamp, id)
                VALUES (?, ?, ?, ?, ?, ?)
                """);
        this.getLogs = scyllaSession.prepare("""
                SELECT book_id, status, MAX(book_title) AS book_title, COUNT(*) AS changes_count
                FROM order_status_log
                WHERE bucket = ?
                GROUP BY book_id, status;
                """);
        this.deleteLog = scyllaSession.prepare("""
                DELETE FROM order_status_log
                WHERE bucket = ?
                """);
    }

    public void createLog(
            Transaction transaction,
            DocumentReference orderDocument,
            Integer bookId,
            String bookTitle,
            OrderState status,
            Instant timestamp
    ) {
        scyllaSession.execute(createLog.bind(
                timestamp.atZone(BUCKET_TIME_ZONE).toLocalDate(),
                status.name(),
                bookId,
                bookTitle,
                timestamp,
                UUID.randomUUID().toString()
        ).setConsistencyLevel(writeConsistency));
    }

    public void deleteByPeriod(LocalDate from, LocalDate to) {
        for (LocalDate bucket = from; !bucket.isAfter(to); bucket = bucket.plusDays(1)) {
            scyllaSession.execute(deleteLog.bind(bucket).setConsistencyLevel(writeConsistency));
        }
    }

    public OrderStatusAnalytics getAnalytics(
            Instant from,
            Instant to,
            OrderState orderBy,
            int start,
            int limit
    ) {
        if (from.isAfter(to)) {
            return OrderStatusAnalytics.builder().books(List.of()).build();
        }

        final Map<Integer, BookStatusAnalytics> analytics = new HashMap<>();
        final LocalDate fromBucket = from.atZone(BUCKET_TIME_ZONE).toLocalDate();
        final LocalDate toBucket = to.atZone(BUCKET_TIME_ZONE).toLocalDate();

        for (LocalDate bucket = fromBucket; !bucket.isAfter(toBucket); bucket = bucket.plusDays(1)) {
            for (Row row : scyllaSession.execute(
                    getLogs.bind(bucket)
                            .setConsistencyLevel(readConsistency)
                            .setPageSize(FETCH_LIMIT)
            )) {
                final BookStatusAnalytics book = analytics.computeIfAbsent(
                        row.getInt("book_id"),
                        result -> BookStatusAnalytics.builder()
                                .bookId(row.getInt("book_id"))
                                .bookTitle(row.getString("book_title"))
                                .build()
                );
                final long changesCount = row.getLong("changes_count");
                switch (OrderState.valueOf(row.getString("status"))) {
                    case PENDING -> book.setPendingCount(book.getPendingCount() + changesCount);
                    case IN_PROGRESS -> book.setInProgressCount(book.getInProgressCount() + changesCount);
                    case DONE -> book.setDoneCount(book.getDoneCount() + changesCount);
                    case ABORTED -> book.setAbortedCount(book.getAbortedCount() + changesCount);
                }
            }
        }

        final List<BookStatusAnalytics> books = new ArrayList<>(analytics.values());
        books.sort(Comparator
                .comparingLong((BookStatusAnalytics book) -> book.getCount(orderBy))
                .reversed()
                .thenComparing(BookStatusAnalytics::getBookId));

        final int fromIndex = Math.min(start, books.size());
        final int toIndex = Math.min(fromIndex + limit, books.size());
        return OrderStatusAnalytics.builder()
                .books(books.subList(fromIndex, toIndex))
                .build();
    }
}
