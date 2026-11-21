import sys
import sqlite3

if len(sys.argv) < 2:
    print("Usage: python make_admin.py <email>")
    sys.exit(1)

email = sys.argv[1].strip()
conn = sqlite3.connect("smart_ewaste_dev.db")
cursor = conn.cursor()

cursor.execute("UPDATE users SET role = 'admin' WHERE email = ?", (email,))
conn.commit()

if cursor.rowcount > 0:
    print(f"Success: Account '{email}' is now an ADMIN.")
else:
    print(f"Warning: No account found with email '{email}'.")

print("\nCurrent registered accounts:")
for row in cursor.execute("SELECT email, full_name, role FROM users"):
    print(f"  {row[0]} ({row[1]}) -> Role: {row[2]}")

conn.close()
