import os
import json
from PIL import Image, ImageDraw, ImageFont

def draw_infographic(json_path="infographic_data.json", output_path="infographic.png", default_sector="Market Intelligence"):
    # Load JSON data
    data = {}
    if os.path.exists(json_path):
        try:
            with open(json_path, "r", encoding="utf-8") as f:
                content = f.read().strip()
                # Clean up json if model wrapped it in markdown code blocks
                if content.startswith("```json"):
                    content = content[7:]
                if content.endswith("```"):
                    content = content[:-3]
                
                # Check for stray markdown quotes or wrapping
                content = content.strip()
                data = json.loads(content)
        except Exception as e:
            print("Error loading infographic JSON:", e)

    # Set default values if keys are missing
    sector = data.get("market_sector", default_sector)
    cagr = data.get("cagr", "18.5%")
    market_size = data.get("market_size", "$120 Billion")
    region = data.get("region", "Global")
    segments = data.get("segments", {"Infrastructure": 45, "Technology": 35, "Services": 20})
    competitors = data.get("competitors", ["Company A", "Company B", "Company C"])

    # Create base canvas
    width, height = 800, 750
    img = Image.new("RGBA", (width, height), (3, 7, 12, 255))
    draw = ImageDraw.Draw(img)

    # Draw a linear background gradient
    for y in range(height):
        # Interpolate between deep violet (#15082a) and dark blue (#050914)
        r = int(21 - (16 * y / height))
        g = int(8 - (1 * y / height))
        b = int(42 - (22 * y / height))
        draw.line([(0, y), (width, y)], fill=(r, g, b, 255))

    # Try loading Segoe UI/Arial fonts from Windows Fonts
    try:
        font_title = ImageFont.truetype("C:\\Windows\\Fonts\\segoeuib.ttf", 28)
        font_subtitle = ImageFont.truetype("C:\\Windows\\Fonts\\segoeui.ttf", 13)
        font_header = ImageFont.truetype("C:\\Windows\\Fonts\\segoeuib.ttf", 18)
        font_body_bold = ImageFont.truetype("C:\\Windows\\Fonts\\segoeuib.ttf", 15)
        font_body = ImageFont.truetype("C:\\Windows\\Fonts\\segoeui.ttf", 14)
        font_stat = ImageFont.truetype("C:\\Windows\\Fonts\\segoeuib.ttf", 40)
    except IOError:
        try:
            font_title = ImageFont.truetype("C:\\Windows\\Fonts\\arial.ttf", 26)
            font_subtitle = ImageFont.truetype("C:\\Windows\\Fonts\\arial.ttf", 12)
            font_header = ImageFont.truetype("C:\\Windows\\Fonts\\arial.ttf", 16)
            font_body_bold = ImageFont.truetype("C:\\Windows\\Fonts\\arial.ttf", 14)
            font_body = ImageFont.truetype("C:\\Windows\\Fonts\\arial.ttf", 13)
            font_stat = ImageFont.truetype("C:\\Windows\\Fonts\\arial.ttf", 36)
        except IOError:
            font_title = ImageFont.load_default()
            font_subtitle = ImageFont.load_default()
            font_header = ImageFont.load_default()
            font_body_bold = ImageFont.load_default()
            font_body = ImageFont.load_default()
            font_stat = ImageFont.load_default()

    # Draw glowing border (neon cyan)
    draw.rectangle([(10, 10), (width - 10, height - 10)], outline=(0, 245, 255, 100), width=2)
    
    # Title Section
    draw.text((40, 40), sector.upper(), fill=(0, 245, 255, 255), font=font_title)
    draw.text((40, 80), f"STRATEGIC INFOGRAPHIC DASHBOARD | REGION: {region.upper()}", fill=(148, 163, 184, 255), font=font_subtitle)

    # Divider line
    draw.line([(40, 110), (width - 40, 110)], fill=(0, 245, 255, 50), width=1)

    # 1. Key Metrics Section
    draw.text((40, 130), "KEY PERFORMANCE METRICS", fill=(255, 255, 255, 255), font=font_header)
    
    # KPI Card 1 (CAGR)
    draw.rounded_rectangle([(40, 170), (380, 270)], radius=12, fill=(11, 16, 28, 180), outline=(0, 245, 255, 60), width=1)
    draw.text((60, 185), "ANNUAL GROWTH RATE (CAGR)", fill=(148, 163, 184, 255), font=font_subtitle)
    draw.text((60, 210), str(cagr), fill=(0, 245, 255, 255), font=font_stat)

    # KPI Card 2 (Market Size)
    draw.rounded_rectangle([(420, 170), (760, 270)], radius=12, fill=(11, 16, 28, 180), outline=(255, 0, 127, 60), width=1)
    draw.text((440, 185), "ESTIMATED MARKET SIZE", fill=(148, 163, 184, 255), font=font_subtitle)
    draw.text((440, 210), str(market_size), fill=(255, 0, 127, 255), font=font_stat)

    # 2. Segment Analysis Section (Horizontal Progress Bars)
    draw.text((40, 300), "SEGMENT SHARE ESTIMATIONS", fill=(255, 255, 255, 255), font=font_header)
    
    draw.rounded_rectangle([(40, 340), (760, 500)], radius=12, fill=(11, 16, 28, 180), outline=(0, 245, 255, 30), width=1)
    
    # Draw segment progress bars
    y_offset = 360
    for seg_name, seg_val in list(segments.items())[:3]:
        # Handle segment value parsing
        try:
            val_num = float(str(seg_val).replace("%", "").strip())
        except ValueError:
            val_num = 33.3
            
        draw.text((60, y_offset), f"{seg_name}", fill=(248, 250, 252, 255), font=font_body_bold)
        draw.text((700, y_offset), f"{val_num}%", fill=(0, 245, 255, 255), font=font_body_bold)
        
        # Track background
        draw.rounded_rectangle([(60, y_offset + 22), (740, y_offset + 32)], radius=5, fill=(15, 23, 42, 255))
        # Fill (neon cyan)
        fill_width = 60 + int((740 - 60) * (val_num / 100))
        draw.rounded_rectangle([(60, y_offset + 22), (fill_width, y_offset + 32)], radius=5, fill=(0, 245, 255, 255))
        y_offset += 42

    # 3. Top Competitors Section
    draw.text((40, 530), "TOP MARKET LEADERS & PLAYERS", fill=(255, 255, 255, 255), font=font_header)
    
    # Draw competitor cards
    card_width = 220
    x_offset = 40
    for idx, comp in enumerate(list(competitors)[:3]):
        comp_name = str(comp)
        draw.rounded_rectangle([(x_offset, 570), (x_offset + card_width, 660)], radius=12, fill=(11, 16, 28, 180), outline=(147, 51, 234, 80), width=1)
        
        # Rank Badge
        draw.rounded_rectangle([(x_offset + 15, 585), (x_offset + 45, 610)], radius=4, fill=(147, 51, 234, 200))
        draw.text((x_offset + 22, 587), f"#{idx+1}", fill=(255, 255, 255, 255), font=font_body_bold)
        
        # Competitor Name
        if len(comp_name) > 18:
            comp_name = comp_name[:15] + "..."
        draw.text((x_offset + 15, 625), comp_name, fill=(248, 250, 252, 255), font=font_body_bold)
        
        x_offset += card_width + 30

    # Footer
    draw.text((40, 695), "🛰️ DATA SYNTHESIZED BY MARKET INTEL HUB AGENTS", fill=(100, 116, 139, 255), font=font_subtitle)
    draw.text((670, 695), "STATUS: COMPLETED", fill=(34, 197, 94, 255), font=font_subtitle)

    # Save image
    img.save(output_path, "PNG")
    print(f"Infographic image successfully drawn and saved at: {output_path}")
