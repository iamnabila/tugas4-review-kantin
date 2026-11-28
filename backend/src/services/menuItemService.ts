import {
  MenuItemRepository,
  type CreateMenuItemInput,
} from "../repositories/menuItemRepository.ts";
import { withTransaction } from "../db/index.ts";
import { AuditLogService } from "./auditLogService.ts";
import type { MenuItemResponseDto } from "../dtos/menuItemDto.ts";

type MenuItemRow = NonNullable<
  Awaited<ReturnType<MenuItemRepository["findById"]>>
>;
type CurrentUser = { id: number; role: "admin" | "owner" | "customer" };

export class MenuItemService {
  private menuItemRepository: MenuItemRepository;
  private auditLogService: AuditLogService;

  constructor(
    menuItemRepository: MenuItemRepository = new MenuItemRepository(),
    auditLogService: AuditLogService = new AuditLogService(),
  ) {
    this.menuItemRepository = menuItemRepository;
    this.auditLogService = auditLogService;
  }

  private toDto(row: MenuItemRow): MenuItemResponseDto {
    return {
      id: row.id,
      stallId: row.stallId,
      stallName: row.stallName ?? "",
      name: row.name,
      price: row.price,
      isAvailable: row.isAvailable,
    };
  }

  private changedFields(
    before: MenuItemResponseDto,
    after: MenuItemResponseDto,
  ): string[] {
    const fields = ["stallId", "name", "price", "isAvailable"] as const;
    return fields.filter((field) => before[field] !== after[field]);
  }

  async getAllMenuItems(): Promise<MenuItemResponseDto[]> {
    const rows = await this.menuItemRepository.findAll();
    return rows.map((row) => this.toDto(row));
  }

  async getMenuItemById(id: number): Promise<MenuItemResponseDto> {
    const row = await this.menuItemRepository.findById(id);
    if (!row) throw new Error("MENU_ITEM_NOT_FOUND");
    return this.toDto(row);
  }

  // Insert menu + insert audit CREATE_MENU dalam SATU transaksi.
  async createMenuItem(
    input: CreateMenuItemInput,
    user: CurrentUser,
  ): Promise<MenuItemResponseDto> {
    return withTransaction(async (tx) => {
      const created = await this.menuItemRepository.create(input, tx);
      if (!created) throw new Error("MENU_ITEM_NOT_FOUND");
      const row = await this.menuItemRepository.findById(created.id, tx);
      if (!row) throw new Error("MENU_ITEM_NOT_FOUND");
      const after = this.toDto(row);

      await this.auditLogService.record(
        {
          userId: user.id,
          action: "CREATE_MENU",
          targetTable: "MENU_ITEMS",
          targetId: after.id,
          metadata: { after },
        },
        tx,
      );
      return after;
    });
  }

  async updateMenuItem(
    id: number,
    input: Partial<CreateMenuItemInput>,
    user: CurrentUser,
  ): Promise<MenuItemResponseDto> {
    return withTransaction(async (tx) => {
      const current = await this.menuItemRepository.findById(id, tx);
      if (!current) throw new Error("MENU_ITEM_NOT_FOUND");

      const updated = await this.menuItemRepository.update(id, input, tx);
      if (!updated) throw new Error("MENU_ITEM_NOT_FOUND");
      const row = await this.menuItemRepository.findById(id, tx);
      if (!row) throw new Error("MENU_ITEM_NOT_FOUND");

      const before = this.toDto(current);
      const after = this.toDto(row);
      await this.auditLogService.record(
        {
          userId: user.id,
          action: "UPDATE_MENU",
          targetTable: "MENU_ITEMS",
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

  async deleteMenuItem(
    id: number,
    user: CurrentUser,
  ): Promise<MenuItemResponseDto> {
    return withTransaction(async (tx) => {
      const row = await this.menuItemRepository.findById(id, tx);
      if (!row) throw new Error("MENU_ITEM_NOT_FOUND");
      const removed = await this.menuItemRepository.remove(id, tx);
      if (!removed) throw new Error("MENU_ITEM_NOT_FOUND");

      const before = this.toDto(row);
      await this.auditLogService.record(
        {
          userId: user.id,
          action: "DELETE_MENU",
          targetTable: "MENU_ITEMS",
          targetId: id,
          metadata: { before },
        },
        tx,
      );
      return before;
    });
  }
}
