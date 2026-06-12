import streamlit as st
import os
import base64
from dotenv import load_dotenv

# Load env variables
load_dotenv()

# Import your CrewAI logic
from autonomous_market_research_trend_analysis_hub.main import run_crew

# Check if Gemini/Google API key is missing or is the default invalid key
gemini_key = os.environ.get("GEMINI_API_KEY", "")
google_key = os.environ.get("GOOGLE_API_KEY", "")
is_key_invalid = (
    not gemini_key.strip() or 
    not google_key.strip() or 
    "AIzaSyAgoliJX0kVMFk3tIk5D9jzUtQgl6t5hzA" in gemini_key or 
    "AIzaSyAgoliJX0kVMFk3tIk5D9jzUtQgl6t5hzA" in google_key
)

# Page config
st.set_page_config(page_title="Market Research AI", layout="wide")


def get_base64_image(image_path):
    with open(image_path, "rb") as img_file:
        return base64.b64encode(img_file.read()).decode()


img_base64 = get_base64_image(
    "src/autonomous_market_research_trend_analysis_hub/freepik__retouch__65342.png"
)

# 🎨 Background + Styling
st.markdown(
    f"""
    <style>

    header {{
        background: transparent !important;
        box-shadow: none !important;
    
}}
    .stApp {{
        background-image: url("data:image/png;base64,{img_base64}");
        background-size: cover;
        background-position: top center;
        background-attachment: fixed;
    }}

    /* Dark overlay container */
    .main {{
        background-color: rgba(0, 0, 0, 0.75);
        padding: 25px;
        border-radius: 12px;
    }}

    h1, h2, h3 {{
        color: #00ffcc;
        text-align: center;
    }}

    .stTextInput > div > div > input {{
        background-color: rgba(255, 255, 255, 0.1);
        color: black;
        border: 2px solid rgba(255,255,255,0.2);
        
    }}

    .stButton > button {{
        background-color: #00ffcc;
        color: black;
        font-weight: bold;
        border-radius: 10px;
        padding: 10px 20px;
    }}

    .stTextInput > div > div > input:focus {{
        outline: none;
        border: 2px solid #00ffcc;
        box-shadow: 0 0 10px rgba(0, 255, 204, 0.8);
    }}
    </style>
""",
    unsafe_allow_html=True,
)

# 🏷️ Title
st.title("📊 Market Research Report Generator")

# 📊 Sidebar (Option 3)
st.sidebar.header("⚙️ Market Settings")

sector_type = st.sidebar.selectbox(
    "Select Market Type", ["Technology", "Healthcare", "Finance", "Energy", "Retail"]
)

region = st.sidebar.selectbox("Select Region", ["Global", "India", "USA", "Europe"])

demo_mode = st.sidebar.checkbox(
    "🚀 Enable Demo Mode",
    value=is_key_invalid,
    help="Runs report generation using pre-generated mock data (does not call external APIs)."
)

if is_key_invalid:
    st.sidebar.warning("⚠️ Invalid/Placeholder Gemini API key detected in `.env`. Demo Mode is enabled by default.")

# 📝 Input
market_sector = st.text_input(
    "Enter Market Sector", placeholder="e.g., AI in Healthcare, EV Market in India"
)

# 🚀 Button
if st.button("Generate Report"):
    if market_sector.strip() == "":
        st.warning("Please enter a market sector")
    else:
        with st.spinner("Generating report... please wait ⏳" if not demo_mode else "Simulating CrewAI agents in Demo Mode... ⏳"):
            try:
                if demo_mode:
                    import time
                    time.sleep(3)  # Simulate agent reasoning
                    output_file = "strategic_market_analysis_report.md"
                else:
                    # Combine inputs
                    full_input = f"{market_sector} | Type: {sector_type} | Region: {region}"

                    # Run Crew
                    output_file = run_crew(full_input)

                # Read report
                with open(output_file, "r", encoding="utf-8") as f:
                    report_content = f.read()

                st.success("Report Generated Successfully ✅" if not demo_mode else "Demo Report Loaded Successfully (Demo Mode Active) ✅")

                # Dynamic heading
                st.markdown(f"## 📈 Insights for: **{market_sector}**")

                # Show report
                st.markdown(report_content)

                # Download option
                st.download_button(
                    label="📥 Download Report",
                    data=report_content,
                    file_name="market_report.md",
                    mime="text/markdown",
                )

            except Exception as e:
                err_msg = str(e)
                if "API_KEY_INVALID" in err_msg or "API Key not found" in err_msg:
                    st.error("Invalid API Key detected! Falling back to Demo Report.")
                    # Fallback to load strategic report
                    try:
                        with open("strategic_market_analysis_report.md", "r", encoding="utf-8") as f:
                            report_content = f.read()
                        st.markdown(f"## 📈 Insights for: **{market_sector}**")
                        st.markdown(report_content)
                        st.download_button(
                            label="📥 Download Report",
                            data=report_content,
                            file_name="market_report.md",
                            mime="text/markdown",
                        )
                    except Exception as inner_e:
                        st.error(f"Fallback failed: {str(inner_e)}")
                else:
                    st.error(f"Error: {err_msg}")
