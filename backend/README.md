# Corporate LMS Mock Backend

This is a mock implementation of the Corporate LMS Backend using FastAPI.
As requested, it avoids complex encryption and real database setups, making it ideal for rapid frontend integration and testing.

## Features Added:
- **Mock Database:** Hardcoded users (`employee1`, `hr1`, `ceo1`) and a few starting courses.
- **Simplified Authentication:** Uses `OAuth2PasswordBearer` but returns the username as the token (no JWT decoding/encoding).
- **Role-Based Endpoints:** Route protection depending on if the user is a `admin`, `teacher`, or `student`.
  - Students can enroll.
  - Teachers/Admins can create courses.
  - Admins can view all users.

## How to Run:

1. Ensure Python is installed.
2. Navigate to this directory (`backend`).
3. Set up a virtual environment (optional but recommended):
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\\Scripts\\activate
   ```
4. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
5. Run the server:
   ```bash
   uvicorn main:app --reload
   ```

The application will be accessible at `http://127.0.0.1:8000`.
You can view the interactive API documentation at `http://127.0.0.1:8000/docs`.

## Mock Credentials

- **Student:** Username: `employee1`, Password: `password`
- **Teacher:** Username: `hr1`, Password: `password`
- **Admin:** Username: `ceo1`, Password: `password`
