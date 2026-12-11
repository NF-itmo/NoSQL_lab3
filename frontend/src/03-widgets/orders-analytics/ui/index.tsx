import { useState } from "react";
import {
  getOrderStatusAnalytics,
  getOrderStatusChanges,
  type BookStatusAnalytics,
  type OrderState,
  type OrderStatusChange,
} from "@/05-models/order";
import { useErrorNotify } from "@/06-shared/lib/errorNotifier";
import { Pagination } from "@/06-shared/ui/pagination";
import styles from "./index.module.css";

const ANALYTICS_PAGE_SIZE = 10;
const states: OrderState[] = ["PENDING", "IN_PROGRESS", "DONE", "ABORTED"];
const stateTitles: Record<OrderState, string> = {
  PENDING: "Ожидает",
  IN_PROGRESS: "Обрабатывается",
  DONE: "Выдана",
  ABORTED: "Отменена",
};

const toDateTimeInput = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export const OrdersAnalytics = () => {
  const [view, setView] = useState<"books" | "changes">("books");
  const [from, setFrom] = useState(() => toDateTimeInput(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)));
  const [to, setTo] = useState(() => toDateTimeInput(new Date()));
  const [orderBy, setOrderBy] = useState<OrderState>("PENDING");
  const [status, setStatus] = useState<OrderState>("PENDING");
  const [books, setBooks] = useState<BookStatusAnalytics[]>([]);
  const [changes, setChanges] = useState<OrderStatusChange[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [wasSearched, setWasSearched] = useState(false);
  const showError = useErrorNotify();

  const load = async (nextPage: number) => {
    if (!from || !to) {
      showError("Укажите начало и окончание интервала");
      return;
    }

    if (new Date(from) > new Date(to)) {
      showError("Начало интервала должно быть раньше окончания");
      return;
    }

    setIsLoading(true);
    setWasSearched(false);
    try {
      const fromDate = new Date(from).toISOString();
      const toDate = new Date(to).toISOString();

      if (view === "books") {
        const analytics = await getOrderStatusAnalytics(
          fromDate, toDate, orderBy,
          nextPage * ANALYTICS_PAGE_SIZE, ANALYTICS_PAGE_SIZE + 1,
        );
        setBooks(analytics.books);
      } else {
        const result = await getOrderStatusChanges(
          status, fromDate, toDate,
          nextPage * ANALYTICS_PAGE_SIZE, ANALYTICS_PAGE_SIZE,
        );
        setChanges(result.changes);
        setTotalCount(result.totalCount);
      }
      setPage(nextPage);
      setWasSearched(true);
    } catch (error) {
      showError(error);
    } finally {
      setIsLoading(false);
    }
  };

  const visibleBooks = books.slice(0, ANALYTICS_PAGE_SIZE);
  const showEmpty = wasSearched && !isLoading && (view === "books" ? visibleBooks.length === 0 : changes.length === 0);

  const switchView = (nextView: "books" | "changes") => {
    setView(nextView);
    setPage(0);
    setWasSearched(false);
  };

  return (
    <section className={styles.analytics}>
      <h2>Аналитика заявок</h2>
      <div className={styles.tabs}>
        <button type="button" className={view === "books" ? styles.activeTab : ""} disabled={isLoading} onClick={() => switchView("books")}>По книгам</button>
        <button type="button" className={view === "changes" ? styles.activeTab : ""} disabled={isLoading} onClick={() => switchView("changes")}>События</button>
      </div>
      <div className={styles.filters}>
        <label>
          <span>С</span>
          <input type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          <span>По</span>
          <input type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        {view === "books" ? (
          <label>
            <span>Сортировать по</span>
            <select value={orderBy} onChange={(event) => setOrderBy(event.target.value as OrderState)}>
              {states.map((state) => <option key={state} value={state}>{stateTitles[state]}</option>)}
            </select>
          </label>
        ) : (
          <label>
            <span>Статус</span>
            <select value={status} onChange={(event) => setStatus(event.target.value as OrderState)}>
              {states.map((state) => <option key={state} value={state}>{stateTitles[state]}</option>)}
            </select>
          </label>
        )}
        <button type="button" onClick={() => load(0)} disabled={isLoading}>
          {isLoading ? "Загрузка..." : "Найти"}
        </button>
      </div>

      {showEmpty && (
        <p className={styles.message}>За выбранный интервал изменений нет</p>
      )}

      {view === "books" && wasSearched && visibleBooks.length > 0 && <>
        <div className={`${styles.row} ${styles.head}`}>
          <span>Книга</span><span>Ожидает</span><span>Обрабатывается</span><span>Выдана</span><span>Отменена</span>
        </div>
        {visibleBooks.map((book) => (
          <div className={styles.row} key={book.bookId}>
            <span>#{book.bookId} {book.bookTitle}</span>
            <span>{book.pendingCount}</span>
            <span>{book.inProgressCount}</span>
            <span>{book.doneCount}</span>
            <span>{book.abortedCount}</span>
          </div>
        ))}
        <Pagination
          page={page}
          hasNextPage={books.length > ANALYTICS_PAGE_SIZE}
          onPrevious={() => load(page - 1)}
          onNext={() => load(page + 1)}
        />
      </>}

      {view === "changes" && wasSearched && changes.length > 0 && <>
        <p className={styles.count}>Найдено событий: {totalCount}</p>
        <div className={`${styles.changeRow} ${styles.head}`}>
          <span>Книга</span><span>Статус</span><span>Время</span>
        </div>
        {changes.map((change, index) => (
          <div className={styles.changeRow} key={`${change.bookId}-${change.timestamp}-${index}`}>
            <span>#{change.bookId} {change.bookTitle}</span>
            <span>{stateTitles[change.status]}</span>
            <time dateTime={change.timestamp}>{new Date(change.timestamp).toLocaleString("ru-RU")}</time>
          </div>
        ))}
        <Pagination
          page={page}
          hasNextPage={(page + 1) * ANALYTICS_PAGE_SIZE < totalCount}
          onPrevious={() => load(page - 1)}
          onNext={() => load(page + 1)}
        />
      </>}
    </section>
  );
};
