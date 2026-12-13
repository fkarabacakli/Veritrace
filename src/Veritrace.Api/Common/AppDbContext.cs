using Microsoft.EntityFrameworkCore;

namespace Veritrace.Api.Common;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
}
