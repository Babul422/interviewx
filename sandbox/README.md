# Isolated Code Execution Sandbox

- **Technology Stack:** Linux cgroups v2, Docker / Piston / Judge0, Seccomp restricted syscall filters.
- **Milestone:** Scheduled for Milestone 3.1.
- **Scope:** Safely execute untrusted candidate code (Python, C++, Java, Node.js) against test cases in isolated ephemeral containers with strict CPU, memory, and timeout constraints. Untrusted code is NEVER executed inside the core Express server.

