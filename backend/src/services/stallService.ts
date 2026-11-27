import {
  StallRepository,
  type FindAllParams,
} from "../repositories/stallRepository.ts";
import { MenuItemRepository } from "../repositories/menuItemRepository.ts";
import { AppError } from "../utils/AppError.ts";
import { withTransaction } from "../db/index.ts";
import { AuditLogService } from "./auditLogService.ts";
import type { MenuItemDto, StallResponseDto } from "../dtos/stallDto.ts";
import type {
  CreateStallBody,
  UpdateStallBody,
} from "../schemas/stallSchema.ts";

type StallRow = NonNullable<Awaited<ReturnType<StallRepository["findById"]>>>;
type CurrentUser = { id: number; role: "admin" | "owner" | "customer" };

export class StallService {
  private stallRepository: StallRepository;
  private menuItemRepository: MenuItemRepository;
  private auditLogService: AuditLogService;

  constructor(
    stallRepository: StallRepository = new StallRepository(),
    menuItemRepository: MenuItemRepository = new MenuItemRepository(),
    auditLogService: AuditLogService = new AuditLogService(),
  ) {
    this.stallRepository = stallRepository;
    this.menuItemRepository = menuItemRepository;
    this.auditLogService = auditLogService;
  }

  private changedFields(
    before: StallResponseDto,
    after: StallResponseDto,
  ): string[] {
    const fields = ["name", "category", "location", "description"] as const;
    return fields.filter((field) => before[field] !== after[field]);
  }

  // Mapping row DB -> DTO API (sekaligus logika bisnis isPopular).
  private toDto(row: StallRow): StallResponseDto {
    const avgRating = Number(row.avgRating);
    return {
      id: row.id,
      ownerId: row.ownerId,
      name: row.name,
      category: row.category,
      location: row.location,
      description: row.description,
      avgRating,
      reviewCount: row.reviewCount,
      isPopular: avgRating >= 4.7,
    };
  }

  private async findOrFail(id: number): Promise<StallRow> {
    const row = await this.stallRepository.findById(id);
    if (!row) throw new AppError(404, "Data warung tidak ditemukan");
    return row;
  }

  async getAllStalls(params: FindAllParams) {
    const { rows, total } = await this.stallRepository.findAll(params);
    return { data: rows.map((row) => this.toDto(row)), total };
  }

  async getStallById(id: number): Promise<StallResponseDto> {
    return this.toDto(await this.findOrFail(id));
  }

  async getStallMenus(id: number): Promise<MenuItemDto[]> {
    await this.findOrFail(id);
    return this.menuItemRepository.findByStallId(id);
  }

  // ownerId diambil dari token (user yang sedang login), BUKAN dari body.
  // Insert warung + audit CREATE_STALL dalam satu transaksi.
  async createStall(
    input: CreateStallBody,
    user: CurrentUser,
  ): Promise<StallResponseDto> {
    return withTransaction(async (tx) => {
      const row = await this.stallRepository.create(
        { ...input, ownerId: user.id },
        tx,
      );
      if (!row) throw new AppError(500, "Gagal membuat warung");
      const after = this.toDto(row);

      await this.auditLogService.record(
        {
          userId: user.id,
          action: "CREATE_STALL",
          targetTable: "STALLS",
          targetId: after.id,
          metadata: { after },
        },
        tx,
      );
      return after;
    });
  }

  async updateStall(
    id: number,
    input: UpdateStallBody,
    user: CurrentUser,
  ): Promise<StallResponseDto> {
    const stall = await this.findOrFail(id);

    // Owner hanya boleh mengubah warung miliknya sendiri. Admin bebas.
    if (user.role === "owner" && stall.ownerId !== user.id) {
      throw new AppError(
        403,
        "Anda hanya boleh mengubah warung milik Anda sendiri",
      );
    }

    return withTransaction(async (tx) => {
      const row = await this.stallRepository.update(id, input, tx);
      if (!row) throw new AppError(404, "Data warung tidak ditemukan");

      const before = this.toDto(stall);
      const after = this.toDto(row);
      await this.auditLogService.record(
        {
          userId: user.id,
          action: "UPDATE_STALL",
          targetTable: "STALLS",
          targetId: id,
          metadata: {
            before,
            after,
            changed: this.changedFields(before, after),
          },
        },
        tx,
      );
      return after;
    });
  }

  // Hapus warung (+ menu, review, like, flag) dan audit DELETE_STALL
  // dalam satu transaksi: gagal satu, batal semua.
  async deleteStall(id: number, user: CurrentUser): Promise<StallResponseDto> {
    await this.findOrFail(id);
    return withTransaction(async (tx) => {
      const row = await this.stallRepository.remove(id, tx);
      if (!row) throw new AppError(404, "Data warung tidak ditemukan");
      const before = this.toDto(row);

      await this.auditLogService.record(
        {
          userId: user.id,
          action: "DELETE_STALL",
          targetTable: "STALLS",
          targetId: id,
          metadata: { before },
        },
        tx,
      );
      return before;
    });
  }
}
