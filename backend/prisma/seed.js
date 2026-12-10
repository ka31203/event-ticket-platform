import bcrypt from "bcrypt";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { fileURLToPath } from "node:url";
import { categories, events, locations } from "../../frontend/src/data/events.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const prisma = new PrismaClient();

const roles = [
  {
    key: "CUSTOMER",
    name: "Khách hàng",
    description: "Đặt vé, xem vé và quản lý hồ sơ cá nhân",
    permissions: ["event:read", "ticket:create", "ticket:read", "profile:update"],
    isSystem: true,
  },
  {
    key: "ADMIN",
    name: "Quản trị viên",
    description: "Toàn quyền quản lý sự kiện, đơn hàng, tài khoản và báo cáo",
    permissions: ["admin:access", "event:write", "order:write", "account:write", "report:read"],
    isSystem: true,
  },
];

const accounts = [
  {
    name: "Trần Quản Trị",
    email: "admin@soundpass.vn",
    password: "Admin@123",
    phone: "0902 000 001",
    city: "TP. Hồ Chí Minh",
    roleKey: "ADMIN",
  },
  {
    name: "Nguyễn Minh Anh",
    email: "minhanh.nguyen@example.com",
    password: "User@123",
    phone: "0901 234 567",
    city: "TP. Hồ Chí Minh",
    roleKey: "CUSTOMER",
  },
  {
    name: "Trần Quốc Bảo",
    email: "quocbao.tran@example.com",
    password: "User@123",
    phone: "0903 456 789",
    city: "Hà Nội",
    roleKey: "CUSTOMER",
  },
  {
    name: "Lê Thu Hà",
    email: "thuha.le@example.com",
    password: "User@123",
    phone: "0904 111 222",
    city: "Đà Nẵng",
    roleKey: "CUSTOMER",
  },
];

async function main() {
  for (const role of roles) {
    await prisma.role.upsert({
      where: { key: role.key },
      update: { name: role.name, description: role.description, permissions: role.permissions, isSystem: true },
      create: role,
    });
  }

  for (const account of accounts) {
    const { password, ...profile } = account;
    await prisma.user.upsert({
      where: { email: account.email },
      update: { ...profile, passwordHash: await bcrypt.hash(password, 12), status: "ACTIVE" },
      create: { ...profile, passwordHash: await bcrypt.hash(password, 12) },
    });
  }

  for (const location of locations) {
    await prisma.region.upsert({
      where: { slug: location.id },
      update: { description: location.region },
      create: { slug: location.id, name: location.name, description: location.region },
    });
  }
  for (const category of categories.filter((item) => item.id !== "all")) {
    await prisma.category.upsert({
      where: { slug: category.id },
      update: { description: category.description },
      create: { slug: category.id, name: category.name, description: category.description },
    });
  }
  for (const event of events) {
    const date = new Date(`${event.date}T${event.time || "19:00"}:00+07:00`);
    const endDate = new Date(`${event.date}T${event.endTime || event.time || "21:00"}:00+07:00`);
    const region = await prisma.region.findUniqueOrThrow({ where: { slug: event.locationId } });
    const category = await prisma.category.findUniqueOrThrow({ where: { slug: event.category } });
    const savedEvent = await prisma.event.upsert({
      where: { slug: event.id },
      update: {
        title: event.name, description: event.description.join("\n\n"), imageUrl: event.image,
        location: event.venue, address: event.address, organizer: event.organizer.name,
        startDate: date, endDate, featured: event.featured, regionId: region.id, categoryId: category.id,
        status: event.status === "cancelled" ? "CANCELLED" : "PUBLISHED",
      },
      create: {
        slug: event.id, title: event.name, description: event.description.join("\n\n"), imageUrl: event.image,
        location: event.venue, address: event.address, organizer: event.organizer.name,
        startDate: date, endDate, featured: event.featured, regionId: region.id, categoryId: category.id,
        status: event.status === "cancelled" ? "CANCELLED" : "PUBLISHED",
      },
    });
    for (const type of event.ticketTypes) {
      const ticketTypeId = `${event.id}__${type.id}`;
      const quantity = Math.max(type.total, (type.sold || 0) + 50);
      await prisma.ticketType.upsert({
        where: { id: ticketTypeId },
        // Seed defaults only when missing; Render runs this on every start and must not reset admin-edited tickets.
        update: {},
        create: { id: ticketTypeId, eventId: savedEvent.id, name: type.name, description: type.note || null, price: type.price, quantity, sold: type.sold, status: "ACTIVE" },
      });
    }
  }

  console.log(`Seeded ${roles.length} roles, ${accounts.length} accounts, ${locations.length} regions, ${categories.length - 1} categories and ${events.length} events.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
