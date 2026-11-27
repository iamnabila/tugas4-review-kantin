import { ReviewRepository } from "../repositories/reviewRepository.ts";
import { StallRepository } from "../repositories/stallRepository.ts";
import { AppError } from "../utils/AppError.ts";
import type { ReviewResponseDto } from "../dtos/reviewDto.ts";
import type { CreateReviewBody } from "../schemas/stallSchema.ts";
import { withTransaction } from "../db/index.ts";
import { AuditLogService } from "./auditLogService.ts";

type ReviewRow = NonNullable<Awaited<ReturnType<ReviewRepository["findById"]>>>;
type CurrentUser = { id: number; role: "admin" | "owner" | "customer" };

// Pelanggaran UNIQUE di SQL Server bernomor 2627 / 2601. Drizzle membungkus
// error asli di "cause", jadi dua-duanya dicek.
function isUniqueViolation(error: unknown): boolean {
  const err = error as { number?: number; message?: string; cause?: unknown };
  const cause = err?.cause as { number?: number } | undefined;
  return (
    err?.number === 2627 ||
    err?.number === 2601 ||
    cause?.number === 2627 ||
    cause?.number === 2601 ||
    (typeof err?.message === "string" &&
      err.message.toLowerCase().includes("unique"))
  );
}

export class ReviewService {
  private reviewRepository: ReviewRepository;
  private stallRepository: StallRepository;
  private auditLogService: AuditLogService;

  constructor(
    reviewRepository: ReviewRepository = new ReviewRepository(),
    stallRepository: StallRepository = new StallRepository(),
    auditLogService: AuditLogService = new AuditLogService(),
  ) {
    this.reviewRepository = reviewRepository;
    this.stallRepository = stallRepository;
    this.auditLogService = auditLogService;
  }

  private toDto(row: ReviewRow): ReviewResponseDto {
    return {
      id: row.id,
      stallId: row.stallId,
      userId: row.userId,
      userName: row.userName ?? "",
      rating: row.rating,
      comment: row.comment,
      likeCount: row.likeCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async getAllReviews(): Promise<ReviewResponseDto[]> {
    const rows = await this.reviewRepository.findAll();
    return rows.map((row) => this.toDto(row));
  }

  // stallId dari URL, userId dari token. Tidak ada yang diambil dari body.
  // Insert review + audit CREATE_REVIEW dalam satu transaksi.
  async createReview(
    stallId: number,
    userId: number,
    input: CreateReviewBody,
  ): Promise<ReviewResponseDto> {
    const stall = await this.stallRepository.findById(stallId);
    if (!stall) throw new AppError(404, "Data warung tidak ditemukan");

    try {
      return await withTransaction(async (tx) => {
        const created = await this.reviewRepository.create(
          {
            stallId,
            userId,
            rating: input.rating,
            comment: input.comment ?? null,
          },
          tx,
        );
        if (!created) throw new AppError(500, "Gagal membuat review");
        const row = await this.reviewRepository.findById(created.id, tx);
        if (!row) throw new AppError(500, "Gagal membuat review");
        const after = this.toDto(row);

        await this.auditLogService.record(
          {
            userId,
            action: "CREATE_REVIEW",
            targetTable: "REVIEWS",
            targetId: after.id,
            metadata: { after },
          },
          tx,
        );
        return after;
      });
    } catch (error) {
      // Transaksi sudah di-rollback. Error UNIQUE = user sudah review warung ini.
      if (isUniqueViolation(error)) {
        throw new AppError(409, "Anda sudah pernah mereview warung ini");
      }
      throw error;
    }
  }

  // Hapus review (+ like, flag) dan audit DELETE_REVIEW dalam satu transaksi.
  async deleteReview(
    id: number,
    user: CurrentUser,
  ): Promise<ReviewResponseDto> {
    return withTransaction(async (tx) => {
      const row = await this.reviewRepository.findById(id, tx);
      if (!row) throw new AppError(404, "Data review tidak ditemukan");
      await this.reviewRepository.remove(id, tx);
      const before = this.toDto(row);

      await this.auditLogService.record(
        {
          userId: user.id,
          action: "DELETE_REVIEW",
          targetTable: "REVIEWS",
          targetId: id,
          metadata: { before },
        },
        tx,
      );
      return before;
    });
  }
}
