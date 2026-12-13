using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Veritrace.Api.Migrations
{
    /// <inheritdoc />
    public partial class RequirementAndTestNumbers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_TestCases_ProjectId",
                table: "TestCases");

            migrationBuilder.AddColumn<int>(
                name: "Number",
                table: "TestCases",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Number",
                table: "Requirements",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "RequirementSeq",
                table: "Projects",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "TestSeq",
                table: "Projects",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // Number existing rows per project (oldest first) and start each project's counter after them.
            migrationBuilder.Sql("""
                UPDATE "Requirements" r SET "Number" = x.n
                FROM (SELECT r2."Id", ROW_NUMBER() OVER (PARTITION BY e."ProjectId" ORDER BY r2."UpdatedAt", r2."Id") AS n
                      FROM "Requirements" r2 JOIN "Epics" e ON e."Id" = r2."EpicId") x
                WHERE r."Id" = x."Id";
                UPDATE "TestCases" t SET "Number" = x.n
                FROM (SELECT "Id", ROW_NUMBER() OVER (PARTITION BY "ProjectId" ORDER BY "Id") AS n FROM "TestCases") x
                WHERE t."Id" = x."Id";
                UPDATE "Projects" p SET
                  "RequirementSeq" = COALESCE((SELECT MAX(r."Number") FROM "Requirements" r JOIN "Epics" e ON e."Id" = r."EpicId" WHERE e."ProjectId" = p."Id"), 0),
                  "TestSeq" = COALESCE((SELECT MAX(t."Number") FROM "TestCases" t WHERE t."ProjectId" = p."Id"), 0);
                """);

            migrationBuilder.CreateIndex(
                name: "IX_TestCases_ProjectId_Number",
                table: "TestCases",
                columns: new[] { "ProjectId", "Number" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_TestCases_ProjectId_Number",
                table: "TestCases");

            migrationBuilder.DropColumn(
                name: "Number",
                table: "TestCases");

            migrationBuilder.DropColumn(
                name: "Number",
                table: "Requirements");

            migrationBuilder.DropColumn(
                name: "RequirementSeq",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "TestSeq",
                table: "Projects");

            migrationBuilder.CreateIndex(
                name: "IX_TestCases_ProjectId",
                table: "TestCases",
                column: "ProjectId");
        }
    }
}
