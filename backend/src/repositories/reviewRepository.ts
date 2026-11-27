import { eq } from "drizzle-orm";
import { getDb, type DbOrTx } from "../db/index.ts";
import { flags, likes, reviews, users } from "../db/schema.ts";

export interface CreateReviewInput {
  stallId: number;
  userId: number;
  rating: number;
  comment?: string | null;
}

export class ReviewRepository {
  async findAll() {
    const db = await getDb();
    return db
      .select({
        id: reviews.id,
        stallId: reviews.stallId,
        userId: reviews.userId,
        userName: users.name,
        rating: reviews.rating,
        comment: reviews.comment,
        likeCount: reviews.likeCount,
        createdAt: reviews.createdAt,
        updatedAt: reviews.updatedAt,
      })
      .from(reviews)
      .leftJoin(users, eq(reviews.userId, users.id))
      .orderBy(reviews.id);
  }

  async findById(id: number, tx?: DbOrTx) {
    const db = tx ?? (await getDb());
    const rows = await db
      .select({
        id: reviews.id,
        stallId: reviews.stallId,
        userId: reviews.userId,
        userName: users.name,
        rating: reviews.rating,
        comment: reviews.comment,
        likeCount: reviews.likeCount,
        createdAt: reviews.createdAt,
        updatedAt: reviews.updatedAt,
      })
      .from(reviews)
      .leftJoin(users, eq(reviews.userId, users.id))
      .where(eq(reviews.id, id));
    return rows[0];
  }

  async create(input: CreateReviewInput, tx?: DbOrTx) {
    const db = tx ?? (await getDb());
    const rows = await db
      .insert(reviews)
      .output()
      .values({
        stallId: input.stallId,
        userId: input.userId,
        rating: input.rating,
        comment: input.comment ?? null,
        likeCount: 0,
      });
    return rows[0];
  }

  // Like & flag milik review ini dihapus dulu supaya foreign key tidak menolak.
  async remove(id: number, tx?: DbOrTx) {
    const db = tx ?? (await getDb());
    await db.delete(likes).where(eq(likes.reviewId, id));
    await db.delete(flags).where(eq(flags.reviewId, id));
    const rows = await db.delete(reviews).where(eq(reviews.id, id)).output();
    return rows[0];
  }
}
