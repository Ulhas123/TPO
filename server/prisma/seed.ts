import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { IIITM_COLLEGE_ID, MITS_COLLEGE_ID, SEED_COLLEGES, SGSITS_COLLEGE_ID } from "../src/data/collegesData";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Password@123";

async function main() {
  console.log("Seeding CampusTPO Multi-College SaaS database...");

  // Clear existing data in dependency order for idempotent seeding
  await prisma.application.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.drive.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.recruiterProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.college.deleteMany();

  for (const col of SEED_COLLEGES) {
    await prisma.college.create({
      data: {
        id: col.id,
        slug: col.slug,
        name: col.name,
        shortName: col.shortName,
        city: col.city,
        accreditation: col.accreditation,
        website: col.website,
        tpoEmail: col.tpoEmail,
        studentEmailDomain: col.studentEmailDomain,
        enrollmentExample: col.enrollmentExample,
        branchesJson: JSON.stringify(col.branches),
        detailsJson: JSON.stringify(col.details),
      },
    });
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // =========================================================================
  // 1. MITS-DU Gwalior (Preserved intact)
  // =========================================================================
  await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "tnp@mitsgwalior.in",
      passwordHash,
      fullName: "Ms. Hemlata Arya",
      role: "TPO",
    },
  });

  const tejasRecruiter = await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "hr@tejasnetworks.example.com",
      passwordHash,
      fullName: "Rohan Deshpande",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          companyName: "Tejas Networks",
          designation: "Senior Talent Acquisition Specialist",
          companyWebsite: "https://www.tejasnetworks.com",
          phone: "+91 80 4179 4600",
          approvalStatus: "APPROVED",
        },
      },
    },
    include: { recruiterProfile: true },
  });

  const accentureRecruiter = await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "campus@accenture.example.com",
      passwordHash,
      fullName: "Priya Kapoor",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          companyName: "Accenture India",
          designation: "Campus Recruitment Lead",
          companyWebsite: "https://www.accenture.com/in-en",
          phone: "+91 98765 43210",
          approvalStatus: "APPROVED",
        },
      },
    },
    include: { recruiterProfile: true },
  });

  await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "talent@cgpower.example.com",
      passwordHash,
      fullName: "Vikram Kulkarni",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          companyName: "CG Power & Industrial Solutions",
          designation: "HR Manager - Campus Hiring",
          companyWebsite: "https://www.cgglobal.com",
          phone: "+91 91234 56789",
          approvalStatus: "PENDING",
        },
      },
    },
  });

  const studentEligible = await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "23it1001@mitsgwl.ac.in",
      passwordHash,
      fullName: "Aarav Sharma",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          rollNumber: "0901IT231001",
          branch: "IT",
          graduationYear: 2027,
          cgpa: 8.5,
          activeBacklogs: 0,
          skills: "React, TypeScript, Node.js, SQL",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "23it1042@mitsgwl.ac.in",
      passwordHash,
      fullName: "Rohan Kulkarni",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          rollNumber: "0901IT231042",
          branch: "IT",
          graduationYear: 2027,
          cgpa: 6.0,
          activeBacklogs: 1,
          skills: "Python, HTML, CSS",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "23cs1019@mitsgwl.ac.in",
      passwordHash,
      fullName: "Priya Nair",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          rollNumber: "0901CS231019",
          branch: "CSE",
          graduationYear: 2027,
          cgpa: 8.9,
          activeBacklogs: 0,
          skills: "Java, Spring Boot, PostgreSQL",
          resumeUrl: null,
          verificationStatus: "PENDING",
        },
      },
    },
  });

  const ananyaCse = await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "23cs1007@mitsgwl.ac.in",
      passwordHash,
      fullName: "Ananya Iyer",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          rollNumber: "0901CS231007",
          branch: "CSE",
          graduationYear: 2027,
          cgpa: 9.1,
          activeBacklogs: 0,
          skills: "C++, Go, Kubernetes, React, System Design",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  const kabirAids = await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "23ad1012@mitsgwl.ac.in",
      passwordHash,
      fullName: "Kabir Mehta",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          rollNumber: "0901AD231012",
          branch: "AI_DS",
          graduationYear: 2027,
          cgpa: 8.2,
          activeBacklogs: 0,
          skills: "Python, PyTorch, SQL, FastAPI, Docker",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "23ec1028@mitsgwl.ac.in",
      passwordHash,
      fullName: "Sneha Deshmukh",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          rollNumber: "0901EC231028",
          branch: "ECE",
          graduationYear: 2027,
          cgpa: 7.8,
          activeBacklogs: 0,
          skills: "Embedded C, Verilog, VLSI, Python",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "PENDING",
        },
      },
    },
  });

  const adityaEe = await prisma.user.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      email: "23ee1014@mitsgwl.ac.in",
      passwordHash,
      fullName: "Aditya Tomar",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: MITS_COLLEGE_ID,
          rollNumber: "0901EE231014",
          branch: "EE",
          graduationYear: 2027,
          cgpa: 8.1,
          activeBacklogs: 0,
          skills: "MATLAB Simulink, Power Systems, PLC, C",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  const now = Date.now();
  const daysFromNow = (days: number) => new Date(now + days * 24 * 60 * 60 * 1000);

  const tejasDrive = await prisma.drive.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      postedByRecruiterId: tejasRecruiter.recruiterProfile!.id,
      companyName: "Tejas Networks",
      roleTitle: "Software & Embedded R&D Engineer",
      description:
        "Design and develop optical networking, 5G telecom software, and embedded Linux systems. Open to B.Tech final-year students under MITS-DU Core Domain norms.",
      driveType: "FULL_TIME",
      compensation: "10 LPA",
      location: "Bengaluru",
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(30),
      status: "OPEN",
    },
  });

  const cloudologixDrive = await prisma.drive.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      postedByRecruiterId: null,
      companyName: "Cloudologix",
      roleTitle: "Cloud & Backend Engineering Intern (VIII Sem)",
      description:
        "Full-semester VIII Sem industry internship (DLC-9 eligible) building cloud-native microservices and telemetry pipelines, with PPO conversion opportunity up to 12 LPA.",
      driveType: "INTERNSHIP",
      compensation: "30,000 / month",
      location: "Hyderabad (Hybrid)",
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(20),
      status: "OPEN",
    },
  });

  const airbusDrive = await prisma.drive.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      postedByRecruiterId: null,
      companyName: "Airbus India Pvt. Ltd.",
      roleTitle: "Associate Systems & Flight Software Engineer",
      description:
        "Avionics systems engineering, embedded verification, and aerospace data tooling at Airbus India Engineering Centre.",
      driveType: "FULL_TIME",
      compensation: "12 LPA",
      location: "Bengaluru",
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,EE,ME,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(35),
      status: "OPEN",
    },
  });

  await prisma.drive.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      postedByRecruiterId: accentureRecruiter.recruiterProfile!.id,
      companyName: "Accenture India",
      roleTitle: "Associate Software Engineer (ASE)",
      description:
        "Campus recruitment drive for full-stack application development, cloud engineering, and enterprise technology delivery across India.",
      driveType: "FULL_TIME",
      compensation: "4.5 LPA",
      location: "Gurugram / Pune / Bengaluru",
      minCgpa: 6.5,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,EE,ME,CE,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(25),
      status: "OPEN",
    },
  });

  await prisma.drive.create({
    data: {
      collegeId: MITS_COLLEGE_ID,
      postedByRecruiterId: tejasRecruiter.recruiterProfile!.id,
      companyName: "Tejas Networks",
      roleTitle: "5G & Firmware Engineering Intern",
      description:
        "6-month VIII semester internship on 5G RAN protocols, C/C++ packet processing, and hardware-software validation.",
      driveType: "INTERNSHIP",
      compensation: "35,000 / month",
      location: "Bengaluru",
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,EE",
      graduationYear: 2027,
      deadline: daysFromNow(28),
      status: "PENDING_APPROVAL",
    },
  });

  if (ananyaCse.studentProfile) {
    await prisma.application.create({
      data: {
        driveId: tejasDrive.id,
        studentId: ananyaCse.studentProfile.id,
        status: "SELECTED",
      },
    });
  }
  if (kabirAids.studentProfile) {
    await prisma.application.create({
      data: {
        driveId: cloudologixDrive.id,
        studentId: kabirAids.studentProfile.id,
        status: "SHORTLISTED",
      },
    });
  }
  if (adityaEe.studentProfile) {
    await prisma.application.create({
      data: {
        driveId: airbusDrive.id,
        studentId: adityaEe.studentProfile.id,
        status: "INTERVIEW",
      },
    });
  }

  await prisma.announcement.createMany({
    data: [
      {
        collegeId: MITS_COLLEGE_ID,
        title: "MITS-DU Placement Season Kickoff & Profile Verification",
        message:
          "All full-time final-year students must verify their enrollment details (0901...), CGPA, active backlogs, and upload a resume in the official MITS College format. Profiles are verified by the T&P Cell (tnp@mitsgwalior.in). Remember: formal dress and Institute ID card are mandatory for all campus processes.",
      },
      {
        collegeId: MITS_COLLEGE_ID,
        title: "MITS-DU Placement Policy Reminder: One Student One Job & 2x CTC Rule",
        message:
          "As per MITS-DU Placement Policy (Rules 8–12 & 17), One Student One Job applies (students placed in a Mass Recruiter / Day-1 IT company may appear for a Core domain company, revoking the earlier offer upon selection; core-placed students require >= 2x CTC to upgrade). Skipping 2 consecutive drives or a >= 3.0 LPA eligible drive, or withdrawing mid-process, leads to debarment.",
      },
      {
        collegeId: MITS_COLLEGE_ID,
        title: "VIII Semester Industry Internship (DLC-9) NOC Guidelines",
        message:
          "Students applying for 4–6 month VIII semester internships must submit the Internship Request Form with an authentic offer letter to their HoD / Departmental Internship Coordinator with tnp@mitsgwalior.in in CC to receive the official T&P Cell NOC.",
      },
    ],
  });

  // =========================================================================
  // 2. SGSITS Indore Demo Tenant
  // =========================================================================
  await prisma.user.create({
    data: {
      collegeId: SGSITS_COLLEGE_ID,
      email: "tnp@sgsits.ac.in",
      passwordHash,
      fullName: "Dr. Rajeev Verma",
      role: "TPO",
    },
  });

  const persistentRec = await prisma.user.create({
    data: {
      collegeId: SGSITS_COLLEGE_ID,
      email: "campus@persistent.example.com",
      passwordHash,
      fullName: "Neha Joshi",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          collegeId: SGSITS_COLLEGE_ID,
          companyName: "Persistent Systems",
          designation: "University Relations Lead",
          companyWebsite: "https://www.persistent.com",
          phone: "+91 20 6703 0000",
          approvalStatus: "APPROVED",
        },
      },
    },
    include: { recruiterProfile: true },
  });

  const ishaanStu = await prisma.user.create({
    data: {
      collegeId: SGSITS_COLLEGE_ID,
      email: "0801cs231015@sgsits.ac.in",
      passwordHash,
      fullName: "Ishaan Patidar",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: SGSITS_COLLEGE_ID,
          rollNumber: "0801CS231015",
          branch: "CSE",
          graduationYear: 2027,
          cgpa: 8.7,
          activeBacklogs: 0,
          skills: "Java, React, Microservices, Docker",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  await prisma.user.create({
    data: {
      collegeId: SGSITS_COLLEGE_ID,
      email: "0801me231022@sgsits.ac.in",
      passwordHash,
      fullName: "Meera Tiwari",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: SGSITS_COLLEGE_ID,
          rollNumber: "0801ME231022",
          branch: "ME",
          graduationYear: 2027,
          cgpa: 7.9,
          activeBacklogs: 0,
          skills: "AutoCAD, SolidWorks, ANSYS, Six Sigma",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "PENDING",
        },
      },
    },
  });

  const sgsitsDrive1 = await prisma.drive.create({
    data: {
      collegeId: SGSITS_COLLEGE_ID,
      postedByRecruiterId: persistentRec.recruiterProfile!.id,
      companyName: "Persistent Systems",
      roleTitle: "Software Engineer (Campus Hire)",
      description:
        "Product engineering role in cloud platforms and enterprise AI workflows for SGSITS Indore 2027 graduating batch.",
      driveType: "FULL_TIME",
      compensation: "9.5 LPA",
      location: "Pune / Indore",
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,MCA",
      graduationYear: 2027,
      deadline: daysFromNow(25),
      status: "OPEN",
    },
  });

  await prisma.drive.create({
    data: {
      collegeId: SGSITS_COLLEGE_ID,
      postedByRecruiterId: null,
      companyName: "Cummins India",
      roleTitle: "Graduate Engineer Trainee",
      description:
        "Core mechanical and electrical engineering rotation across powertrain testing and manufacturing excellence.",
      driveType: "FULL_TIME",
      compensation: "8.2 LPA",
      location: "Pune / Phaltan",
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: "ME,EE,IP",
      graduationYear: 2027,
      deadline: daysFromNow(30),
      status: "OPEN",
    },
  });

  if (ishaanStu.studentProfile) {
    await prisma.application.create({
      data: {
        driveId: sgsitsDrive1.id,
        studentId: ishaanStu.studentProfile.id,
        status: "SHORTLISTED",
      },
    });
  }

  await prisma.announcement.create({
    data: {
      collegeId: SGSITS_COLLEGE_ID,
      title: "SGSITS Indore Placement Registration Open (2027 Batch)",
      message:
        "Final-year students of SGSITS Indore are requested to verify their 0801... enrollment details and upload updated PDF resumes for the upcoming campus drives.",
    },
  });

  // =========================================================================
  // 3. ABV-IIITM Gwalior Demo Tenant
  // =========================================================================
  await prisma.user.create({
    data: {
      collegeId: IIITM_COLLEGE_ID,
      email: "placement@iiitm.ac.in",
      passwordHash,
      fullName: "Prof. Anurag Tiwari",
      role: "TPO",
    },
  });

  const razorpayRec = await prisma.user.create({
    data: {
      collegeId: IIITM_COLLEGE_ID,
      email: "university@razorpay.example.com",
      passwordHash,
      fullName: "Siddharth Rao",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          collegeId: IIITM_COLLEGE_ID,
          companyName: "Razorpay",
          designation: "Campus Hiring Manager",
          companyWebsite: "https://razorpay.com",
          phone: "+91 80 4619 0000",
          approvalStatus: "APPROVED",
        },
      },
    },
    include: { recruiterProfile: true },
  });

  await prisma.user.create({
    data: {
      collegeId: IIITM_COLLEGE_ID,
      email: "2023bcs012@iiitm.ac.in",
      passwordHash,
      fullName: "Devansh Gupta",
      role: "STUDENT",
      studentProfile: {
        create: {
          collegeId: IIITM_COLLEGE_ID,
          rollNumber: "2023BCS012",
          branch: "CSE",
          graduationYear: 2027,
          cgpa: 8.8,
          activeBacklogs: 0,
          skills: "Go, Distributed Systems, PostgreSQL, TypeScript",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
  });

  await prisma.drive.create({
    data: {
      collegeId: IIITM_COLLEGE_ID,
      postedByRecruiterId: razorpayRec.recruiterProfile!.id,
      companyName: "Razorpay",
      roleTitle: "SDE - 1 (Payments & FinTech Core)",
      description: "Build resilient high-throughput payment APIs and distributed ledger pipelines at Razorpay Bengaluru.",
      driveType: "FULL_TIME",
      compensation: "22 LPA",
      location: "Bengaluru",
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,IMG,EEE",
      graduationYear: 2027,
      deadline: daysFromNow(22),
      status: "OPEN",
    },
  });

  await prisma.announcement.create({
    data: {
      collegeId: IIITM_COLLEGE_ID,
      title: "ABV-IIITM Gwalior Campus Hiring Cycle 2026-27",
      message:
        "Welcome to the ABV-IIITM Placement Cell portal on CampusTPO. Eligible B.Tech/IMT/IPG students may review active drives and verify CGPA before applying.",
    },
  });

  console.log("CampusTPO multi-college seed completed!");
  console.log(`Demo password: ${DEMO_PASSWORD}`);
  console.log(`MITS-DU Gwalior TPO: tnp@mitsgwalior.in | Student: ${studentEligible.email}`);
  console.log("SGSITS Indore TPO: tnp@sgsits.ac.in | Student: 0801cs231015@sgsits.ac.in");
  console.log("ABV-IIITM Gwalior TPO: placement@iiitm.ac.in | Student: 2023bcs012@iiitm.ac.in");
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
